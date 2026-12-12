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
