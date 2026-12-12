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
