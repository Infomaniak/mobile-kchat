// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import NetInfo, {NetInfoStateType, type NetInfoState, type NetInfoSubscription} from '@react-native-community/netinfo';
import {AppState, DeviceEventEmitter, type AppStateStatus, type NativeEventSubscription} from 'react-native';
import {BehaviorSubject} from 'rxjs';
import {distinctUntilChanged} from 'rxjs/operators';

import {fetchStatusByIds, fetchTeamScheduledAbsences} from '@actions/remote/user';
import {handleWebSocketEvent} from '@actions/websocket/event';
import {BASE_SERVER_URL} from '@client/rest/constants';
import WebSocketClient from '@client/websocket';
import {Events, General} from '@constants';
import DatabaseManager from '@database/manager';
import {getCurrentTeamId} from '@queries/servers/system';
import {queryAllUsers} from '@queries/servers/user';
import {toMilliseconds} from '@utils/datetime';
import {isMainActivity} from '@utils/helpers';
import {logError} from '@utils/log';

const WAIT_UNTIL_NEXT = toMilliseconds({seconds: 5});

class WebsocketManagerSingleton {
    private connectedSubjects: {[serverUrl: string]: BehaviorSubject<WebsocketConnectedState>} = {};

    private clients: Record<string, WebSocketClient> = {};
    private connectionTimerIDs: Record<string, NodeJS.Timeout> = {};
    private netConnected = false;
    private netType: NetInfoStateType = NetInfoStateType.none;
    private previousActiveState: boolean;
    private statusUpdatesIntervalIDs: Record<string, NodeJS.Timeout> = {};
    private isOpeningAll = false;
    private connectedOnceUrls = new Set<string>();
    private needsSyncOnConnectUrls = new Set<string>();

    private appStateSubscription: NativeEventSubscription | undefined;
    private netStateSubscription: NetInfoSubscription | undefined;

    constructor() {
        this.previousActiveState = AppState.currentState === 'active';
    }

    public init = async (serverCredentials: ServerCredential[]) => {
        const netInfo = await NetInfo.fetch();
        this.netConnected = Boolean(netInfo.isConnected);
        this.netType = netInfo.type;
        serverCredentials.
            filter(({serverUrl}) => serverUrl !== BASE_SERVER_URL).
            forEach(
                ({serverUrl, token}) => {
                    try {
                        DatabaseManager.getServerDatabaseAndOperator(serverUrl);
                        this.createClient(serverUrl, token);
                    } catch (error) {
                        logError('WebsocketManager init error', error);
                    }
                },
            );

        this.appStateSubscription?.remove();
        this.netStateSubscription?.();

        this.appStateSubscription = AppState.addEventListener('change', this.onAppStateChange);
        this.netStateSubscription = NetInfo.addEventListener(this.onNetStateChange);
    };

    public invalidateClient = (serverUrl: string) => {
        this.clients[serverUrl]?.close(true);
        this.clients[serverUrl]?.invalidate();
        clearTimeout(this.connectionTimerIDs[serverUrl]);
        delete this.clients[serverUrl];
        this.connectedOnceUrls.delete(serverUrl);
        this.needsSyncOnConnectUrls.delete(serverUrl);

        // We don't remove the connected subject so any potential client invalidation
        // and subsequent creation of the client can still be observed by the component.
        // Being purist, this is a memory leak, since we never clean any server url,
        // but since this information lives in memory and we don't expect many servers
        // to be added and removed in one single session, this should be fine.
        this.getConnectedSubject(serverUrl).next('not_connected');
    };

    public createClient = (serverUrl: string, bearerToken: string) => {
        if (this.clients[serverUrl]) {
            this.invalidateClient(serverUrl);
        }

        const client = new WebSocketClient(serverUrl, bearerToken);

        const isCurrentClient = () => this.clients[serverUrl] === client;

        client.setConnectedCallback(() => isCurrentClient() && this.onConnected(serverUrl));
        client.setEventCallback((evt: WebSocketMessage) => handleWebSocketEvent(serverUrl, evt));

        client.setCloseCallback((connectFailCount: number) => this.onWebsocketClose(serverUrl, connectFailCount));

        this.clients[serverUrl] = client;

        return this.clients[serverUrl];
    };

    public closeAll = () => {
        for (const url of Object.keys(this.clients)) {
            const client = this.clients[url];
            client.close(true);
            client.invalidate();
            this.getConnectedSubject(url).next('not_connected');
        }
    };

    public openAll = async () => {
        if (this.isOpeningAll) {
            return;
        }
        this.isOpeningAll = true;
        try {
            let queued = 0;
            const activeServerUrl = await DatabaseManager.getActiveServerUrl();
            for (const clientUrl of Object.keys(this.clients)) {
                if (clientUrl === activeServerUrl) {
                    this.initializeClient(clientUrl);
                } else {
                    queued += 1;
                    this.getConnectedSubject(clientUrl).next('connecting');
                    this.connectionTimerIDs[clientUrl] = setTimeout(() => this.initializeClient(clientUrl), WAIT_UNTIL_NEXT * queued);
                }
            }
        } finally {
            this.isOpeningAll = false;
        }
    };

    public isConnected = (serverUrl: string): boolean => {
        return this.clients[serverUrl]?.isConnected();
    };

    public observeWebsocketState = (serverUrl: string) => {
        return this.getConnectedSubject(serverUrl).asObservable().pipe(
            distinctUntilChanged(),
        );
    };

    private getConnectedSubject = (serverUrl: string) => {
        if (!this.connectedSubjects[serverUrl]) {
            this.connectedSubjects[serverUrl] = new BehaviorSubject(this.isConnected(serverUrl) ? 'connected' : 'not_connected');
        }

        return this.connectedSubjects[serverUrl];
    };

    private cancelConnectTimers = () => {
        for (const [url, timer] of Object.entries(this.connectionTimerIDs)) {
            clearTimeout(timer);
            delete this.connectionTimerIDs[url];
        }
    };

    public initializeClient = async (serverUrl: string) => {
        const client: WebSocketClient = this.clients[serverUrl];
        if (!client) {
            return;
        }
        clearTimeout(this.connectionTimerIDs[serverUrl]);
        delete this.connectionTimerIDs[serverUrl];
        if (client.isConnected()) {
            this.getConnectedSubject(serverUrl).next('connected');
        } else {
            client.initialize({});
        }
    };

    private onConnected = (serverUrl: string) => {
        this.startPeriodicStatusUpdates(serverUrl);
        this.getConnectedSubject(serverUrl).next('connected');

        const shouldSync = this.needsSyncOnConnectUrls.delete(serverUrl);
        this.connectedOnceUrls.add(serverUrl);

        if (shouldSync) {
            DeviceEventEmitter.emit(Events.WEBSOCKET_RECONNECTED, {serverUrl});
        }
    };

    private onWebsocketClose = async (serverUrl: string, connectFailCount: number) => {
        this.getConnectedSubject(serverUrl).next('not_connected');
        if (this.connectedOnceUrls.has(serverUrl) && this.previousActiveState) {
            this.needsSyncOnConnectUrls.add(serverUrl);
        }

        if (connectFailCount <= 1) { // First fail
            this.stopPeriodicStatusUpdates(serverUrl);
        }
    };

    private startPeriodicStatusUpdates(serverUrl: string) {
        let currentId = this.statusUpdatesIntervalIDs[serverUrl];
        if (currentId != null) {
            clearInterval(currentId);
        }

        currentId = setInterval(() => this.fetchStatusesForServer(serverUrl), General.STATUS_INTERVAL);
        this.statusUpdatesIntervalIDs[serverUrl] = currentId;
        this.fetchStatusesForServer(serverUrl);
    }

    // Fetches the status of every user of the server, the current user included: it is the only
    // resync that can catch up a status change made from another device when the websocket
    // STATUS_CHANGED event was missed (background, flaky connection).
    private fetchStatusesForServer = async (serverUrl: string) => {
        const database = DatabaseManager.serverDatabases[serverUrl];
        if (!database) {
            return;
        }

        const userIds = await queryAllUsers(database.database).fetchIds();
        fetchStatusByIds(serverUrl, userIds);
    };

    // Same resync for the scheduled absences: the deferred entry actions fetch them once per
    // cold start, so an absence created or updated from another device while the app was dead
    // or missed the SCHEDULED_ABSENCE_UPDATED event would never be applied.
    private fetchActiveServerData = async () => {
        const activeServerUrl = await DatabaseManager.getActiveServerUrl();
        if (!activeServerUrl || !this.clients[activeServerUrl]) {
            return;
        }

        this.fetchStatusesForServer(activeServerUrl);

        const database = DatabaseManager.serverDatabases[activeServerUrl];
        if (!database) {
            return;
        }

        const currentTeamId = await getCurrentTeamId(database.database);
        if (currentTeamId) {
            fetchTeamScheduledAbsences(activeServerUrl, currentTeamId);
        }
    };

    private stopPeriodicStatusUpdates(serverUrl: string) {
        clearInterval(this.statusUpdatesIntervalIDs[serverUrl]);
        delete this.statusUpdatesIntervalIDs[serverUrl];
    }

    private onAppStateChange = (appState: AppStateStatus) => {
        const isMain = isMainActivity();
        if (!isMain) {
            return;
        }

        if (appState === 'inactive') {
            return;
        }

        const isActive = appState === 'active';
        this.handleStateChange(this.netConnected, this.netType, isActive);
    };

    private onNetStateChange = (netState: NetInfoState) => {
        const newState = Boolean(netState.isConnected);
        this.handleStateChange(newState, netState.type, this.previousActiveState);
    };

    private handleStateChange = (currentIsConnected: boolean, currentNetType: NetInfoStateType, currentIsActive: boolean) => {
        this.cancelConnectTimers();

        const switchedNetworks = currentIsConnected && currentNetType !== this.netType && this.netType !== 'none';

        this.previousActiveState = currentIsActive;
        this.netConnected = currentIsConnected;
        this.netType = currentNetType;

        if (!currentIsConnected) {
            this.closeAll();
            return;
        }

        if (switchedNetworks) {
            this.closeAll();
        }

        if (currentIsActive) {
            this.openAll().catch((error) => logError('[WebsocketManager] openAll failed', error));
            this.fetchActiveServerData().catch((error) => logError('[WebsocketManager] fetchActiveServerData failed', error));
        } else {
            this.closeAll();
        }
    };

    public getClient = (serverUrl: string): WebSocketClient | undefined => {
        return this.clients[serverUrl];
    };
}

const WebsocketManager = new WebsocketManagerSingleton();
export default WebsocketManager;
