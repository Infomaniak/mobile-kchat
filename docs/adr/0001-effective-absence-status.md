# Le statut « absence » est calculé à l'affichage, jamais écrit dans UserModel.status

Le webapp stocke les absences programmées dans un slice redux séparé et calcule un statut effectif via un sélecteur (`getEffectiveStatusForUserId`), sans jamais écrire `'absence'` dans le store de présence. Le mobile reproduit ce modèle : `UserModel.scheduledAbsence` (colonne JSON, schema v12) porte la donnée, et le statut effectif est résolu par `getEffectiveStatus(user)` dans `app/utils/user` au moment du rendu.

Pourquoi ne pas écrire `user.status = 'absence'` : le champ `status` de WatermelonDB est la source de vérité de la **présence**, réécrit toutes les 60 s par `fetchStatusByIds` (polling `getStatusesByIds`) et par l'event websocket `status_change`. Y écrire `'absence'` serait écrasé au tick suivant, et il faudrait garder un état de restauration par utilisateur — deux sources de vérité qui se battent.

Le calcul à l'affichage a un coût : l'expiration d'une absence (end < maintenant) n'entraîne pas de re-render tant que le modèle ne change pas. C'est acceptable — l'API ne renvoie que les absences non terminées, la purge serveur (`ReconcileScheduledAbsences`, chaque minute) et l'event `scheduled_absence_updated` (payload null) retirent la donnée en base, et le custom status flaggé `scheduled_absence: true` expire comme les autres statuts personnalisés.

Conséquence : tout nouveau site d'affichage de statut doit appeler `getEffectiveStatus`, pas lire `user.status` directement.

## Considered Options

- Écrire `'absence'` dans `UserModel.status` à la réception de l'absence et restaurer le statut de présence à l'expiration — rejeté : conflit avec le polling de présence, état de restauration à maintenir, statut réapparaîtrait erroné après un restore offline.
- Slice redux/effect à la webapp (`scheduledAbsences`) — rejeté : sur mobile le statut vit dans WatermelonDB et les composants s'abonnent au modèle ; un second store bifurquerait l'architecture existante.
