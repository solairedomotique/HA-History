## 1.1.5
- Détection du mode édition natif Home Assistant via les propriétés `preview` et `editMode` transmises par Lovelace.
- Suppression des boutons actualiser et crayon de l'en-tête.
- Affichage des options de gestion et des croix d'exclusion uniquement en mode édition du tableau de bord.
- En mode normal, affichage de l'historique seul avec le lien « En savoir plus ».

## 1.1.4
- Confirmation et remise en évidence des interrupteurs de catégories dans le menu du crayon : lumières, automatisations, prises, présence, téléphone et mouvement.
- Champ texte du nombre d'événements correctement stylé et éditable, valeur par défaut 10, maximum 30.
- Correction de la valeur de secours du champ : 10 au lieu de 30.

## 1.1.3
- Les identifiants techniques ne sont plus affichés directement sous chaque événement.
- Ajout d'un lien « En savoir plus » ouvrant une fenêtre avec le nom et l'identifiant complet de l'entité.
- Ajout d'un bouton de copie de l'identifiant dans cette fenêtre.
- Ajout d'une croix rouge sur chaque événement pour exclure immédiatement son entité de l'historique et l'ajouter à la liste d'exclusion.
- Les détails du déclencheur d'automatisation sont également visibles dans la fenêtre lorsqu'ils sont disponibles.

## 1.1.2
- Champ du nombre d'événements rendu éditable avec saisie numérique directe.
- Valeur par défaut fixée à 10 événements.
- Limite maximale conservée à 30 événements.

## 1.1.1
- Le plafond porte sur les événements, pas sur le nombre d'entités distinctes.
- Plusieurs événements d'une même entité restent affichés s'ils font partie des 30 plus récents.
- Un événement reste dans la chronologie même si l'entité repasse ensuite à l'état inactif ou indisponible.
- Le champ de réglage est renommé « Nombre d'événements à afficher » et reste plafonné à 30.
- Le chargement du journal n'exige plus que l'entité soit dans la liste actuelle des états avant d'accepter son événement.

## 1.1.0
- Remplacement du curseur par un champ numérique pour choisir le nombre d'entités distinctes affichées dans l'historique.
- Valeur réglable de 1 à 30, avec plafond appliqué même si une valeur supérieure est saisie.
- La liste complète des entités prises en charge reste disponible dans le menu d'exclusion avec la recherche.

## 1.0.9
- Remplacement de l'icône d'exclusion par une croix × à droite de chaque entité dans le menu d'édition.
- Ajout d'un champ de recherche filtrant instantanément la liste des entités par nom ou identifiant.

## 1.0.8
- Les événements d'automatisation affichent désormais un résumé français « Déclenchée ».
- Le texte technique du déclencheur est masqué derrière un lien « En savoir plus ».
- Le détail développé affiche le message du déclencheur et l'identifiant de l'automatisation.

## 1.0.7
- Plafond du curseur « Nombre maximum d'entités » fixé à 30.
- Les valeurs enregistrées supérieures à 30 sont ramenées à 30.

## 1.0.6
- Ajout d'un curseur pour limiter le nombre d'entités différentes affichées (1 à 50, 10 par défaut).
- La limite d'entités est enregistrée dans les préférences locales.
- Remplacement du sélecteur d'exclusion par une liste des entités prises en charge avec une icône d'interdiction à droite : un clic exclut immédiatement l'entité.
- Les entités exclues restent listées et peuvent être réintégrées avec le bouton ×.

## 1.0.4
- Ajout d'une liste permettant d'exclure individuellement des entités du journal.
- Sélecteur alimenté automatiquement avec les entités prises en charge par la carte.
- Possibilité de réintégrer une entité exclue.
- Les exclusions sont conservées dans le navigateur et appliquées aux événements historiques et en direct.

## 1.0.3
- Suppression des filtres visibles en haut de la carte.
- Ajout d'un bouton crayon ouvrant les options d'affichage.
- Ajout d'interrupteurs pour activer/désactiver Lumières, Automatisations, Prises, Présence, Téléphone et Mouvement.
- Préférences conservées dans le stockage local du navigateur.
- Les téléphones sont détectés via les entités `device_tracker.*`.

## 1.0.2
- Correction de la récupération de l'historique : recherche progressive jusqu'à obtenir les 30 événements les plus récents.
- Suppression du paramètre de période fixe `hours_to_show` (168 heures).
- La liste interne est désormais limitée à 30 événements et se met à jour en direct.

# Changelog

## 1.0.1
- Filtrage strict aux lumières, prises/interrupteurs, personnes, automatisations, scripts et détecteurs de mouvement/occupation.
- Exclusion des capteurs numériques et des autres capteurs binaires.
- Gestion plus sûre des abonnements aux événements et des erreurs de chargement.
- Écoute des événements natifs `automation_triggered` et `script_started`.

## 1.0.0
- Première version initiale.
