# HA-History

Carte Lovelace Home Assistant : chronologie automatique des événements de la maison.

## Fonctionnalités
- Découverte automatique des lumières, interrupteurs, automatisations, scripts, personnes, trackers de présence et capteurs binaires.
- Historique via les API natives Logbook et History de Home Assistant.
- Actualisation en direct lors des changements d'état.
- 30 événements par défaut, du plus récent au plus ancien.
- Filtres : Tout, Lumières, Automatisations, Prises / interrupteurs, Présence, Sécurité et Autres.
- Filtrage strict : aucun capteur numérique (puissance, énergie, température, réseau, débit, etc.) n'est affiché.
- Les détecteurs binaires sont limités aux classes mouvement et occupation.
- Interface française, heure sur 24 h et thème Home Assistant.
- Aucun backend Python et aucune modification de configuration.yaml.

## Installation HACS
1. HACS → menu ⋮ → Dépôts personnalisés.
2. Ajouter https://github.com/solairedomotique/HA-History avec la catégorie **Dashboard**.
3. Installer HA-History puis recharger le navigateur.
4. Ajouter une carte manuelle au tableau de bord.

## Configuration
La configuration minimale suffit :
```yaml
type: custom:ha-history
```

Options facultatives :
```yaml
type: custom:ha-history
title: Historique de la maison
max_events: 30
hours_to_show: 168
show_filters: true
numeric_min_delta: 0
```

| Option | Défaut | Description |
|---|---:|---|
| title | Historique | Titre |
| max_events | 30 | Nombre affiché (1 à 100) |
| hours_to_show | 168 | Période interrogée en heures (1 à 8760) |
| show_filters | true | Affiche les filtres |
| show_filters | true | Affiche les filtres par catégorie |

## Limites
- Les événements anciens dépendent de la rétention de Recorder. Une donnée purgée ne peut pas être récupérée.
- Le chargement peut être plus long sur une installation ayant énormément de capteurs numériques.
- Les événements disponibles dépendent des entités et intégrations qui alimentent le journal Home Assistant.
- La carte affiche les événements ; elle ne commande aucun appareil.

## Licence
MIT. Voir LICENSE.
