# Le statut « absence » est calculé à l'affichage, jamais écrit dans UserModel.status

Le webapp stocke les absences programmées dans un slice redux séparé et calcule un statut effectif via un sélecteur (`getEffectiveStatusForUserId`), sans jamais écrire `'absence'` dans le store de présence. Le mobile reproduit ce modèle : `UserModel.scheduledAbsence` (colonne JSON, schema v12) porte la donnée, et chaque site d'affichage combine le statut de présence avec le prédicat `hasScheduledAbsence(user)` (voir `app/utils/user`) au moment du rendu.

Pourquoi ne pas écrire `user.status = 'absence'` : le champ `status` de WatermelonDB est la source de vérité de la **présence**, réécrit toutes les 60 s par `fetchStatusByIds` (polling `getStatusesByIds`) et par l'event websocket `status_change`. Y écrire `'absence'` serait écrasé au tick suivant, et il faudrait garder un état de restauration par utilisateur — deux sources de vérité qui se battent.

Le calcul à l'affichage a un coût : l'expiration d'une absence (end < maintenant) n'entraîne pas de re-render tant que le modèle ne change pas. C'est acceptable — l'API ne renvoie que les absences non terminées, la purge serveur (`ReconcileScheduledAbsences`, chaque minute) et l'event `scheduled_absence_updated` (payload null) retirent la donnée en base, et le custom status flaggé `scheduled_absence: true` expire comme les autres statuts personnalisés.

Conséquence : le statut de présence (`UserModel.status`) reste la présence brute en permanence. L'absence n'est jamais un statut transmis : chaque site d'affichage combine le statut réel avec le prédicat `hasScheduledAbsence(user)` (voir le mapping des icônes dans `app/components/user_status`), et l'ancien statut synthétique « absence » (`getEffectiveStatus`) a été retiré.

## Considered Options

- Écrire `'absence'` dans `UserModel.status` à la réception de l'absence et restaurer le statut de présence à l'expiration — rejeté : conflit avec le polling de présence, état de restauration à maintenir, statut réapparaîtrait erroné après un restore offline.
- Slice redux/effect à la webapp (`scheduledAbsences`) — rejeté : sur mobile le statut vit dans WatermelonDB et les composants s'abonnent au modèle ; un second store bifurquerait l'architecture existante.
- Résoudre l'affichage via un statut synthétique « absence » (`getEffectiveStatus` retournant `'absence'`) — abandonné : le statut effectif écrase la présence réelle sur les badges (un utilisateur absent et en ligne ne peut plus être distingué d'un absent hors ligne). L'affichage final combine présence + absence (mapping des icônes, cf. webapp `status_icon.tsx`).
