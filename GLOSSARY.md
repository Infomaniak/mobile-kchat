# kChat Mobile

Application mobile kChat (fork React Native de Mattermost mobile) : messagerie d'équipe kSuite avec base WatermelonDB par serveur, actions remote/websocket, et produits modulaires (`agents`, `calls`, `playbooks`).

## Language

**Absence programmée**:
Absence planifiée à l'avance via le calendrier kSuite, synchronisée dans kChat par l'API avec une date de début et une date de fin. La feature porte ce nom même lorsqu'elle est déjà commencée.
_Avoid_: congé, répondeur programmé, OOO

**Absence en cours**:
Absence programmée dont la période de validité a commencé (start ≤ maintenant ≤ end). Terme affiché à l'utilisateur.
_Avoid_: absence active, absence en cours de validité

**Statut effectif**:
Statut affiché pour un utilisateur : `absence` si une absence programmée est en cours ou à venir, sinon le statut de présence brut (online/away/dnd/offline). Calculé à l'affichage, jamais persisté.
_Avoid_: statut calculé, statut composite

**Répondeur**:
Message automatique configuré par l'utilisateur dans le portail kSuite, envoyé en réponse aux messages reçus pendant son absence. Son texte n'est pas exposé par l'API kChat.
_Avoid_: message d'absence (terme des maquettes, source de confusion avec le statut)
