# HA-History

Carte Lovelace Home Assistant affichant une chronologie des événements utiles de la maison.

## Événements affichés
- Lumières (`light.*`)
- Prises et interrupteurs (`switch.*`)
- Personnes (`person.*`)
- Automatisations (`automation.*`) et scripts (`script.*`)
- Détecteurs de mouvement et d'occupation (`binary_sensor.*` avec la classe `motion` ou `occupancy`)

Les capteurs numériques (température, puissance, énergie, réseau, débit, etc.), les autres capteurs binaires et les trackers techniques ne sont pas affichés.

## Fonctionnalités
- Historique depuis le journal natif Home Assistant (Logbook / Recorder).
- Événements en direct via le bus d'événements Home Assistant.
- Filtres par catégorie.
- 30 événements par défaut, du plus récent au plus ancien.
- Interface française et heure sur 24 h.
- Aucun backend Python et aucune modification de `configuration.yaml`.

## Installation HACS
1. HACS → menu ⋮ → Dépôts personnalisés.
2. Ajouter `https://github.com/solairedomotique/HA-History` avec la catégorie **Dashboard**.
3. Installer HA-History puis recharger les ressources du navigateur.
4. Ajouter une carte manuelle :

```yaml
type: custom:ha-history
title: Historique de la maison
max_events: 30
hours_to_show: 168
```

## Options
| Option | Défaut | Description |
|---|---:|---|
| `title` | Historique | Titre de la carte |
| `max_events` | 30 | Nombre d'événements affichés (1 à 100) |
| `hours_to_show` | 168 | Période d'historique en heures (1 à 8760) |
| `show_filters` | true | Affiche ou masque les filtres |

## Limites connues
- Les événements historiques dépendent de la conservation des données par Recorder. Les données purgées ne peuvent pas être récupérées.
- Les automatisations sont visibles lorsqu'elles déclenchent l'événement natif `automation_triggered`.
- Les scripts sont visibles lorsqu'ils déclenchent l'événement natif `script_started`.
- La validation syntaxique du JavaScript ne remplace pas un essai sur une instance Home Assistant réelle.

## Licence
MIT. Voir [LICENSE](LICENSE).
