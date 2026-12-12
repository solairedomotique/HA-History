/* HA-History 1.1.5 - Solaire-Domotique - MIT */
const DEFAULTS = { title: "Historique", max_events: 10 };
const CATEGORIES = [
  ["lights","Lumières","💡"],
  ["automations","Automatisations","⚙️"],
  ["switches","Prises","🔌"],
  ["presence","Présence","👤"],
  ["phones","Téléphone","📱"],
  ["motion","Mouvement","🚶"]
];
const DOMAIN_CATEGORY = { light:"lights", switch:"switches", automation:"automations", script:"automations", person:"presence", device_tracker:"phones" };
const ICONS = { lights:"💡", automations:"⚙️", switches:"🔌", presence:"👤", phones:"📱", motion:"🚶" };
const DEFAULT_ENABLED = { lights:true, automations:true, switches:true, presence:true, phones:true, motion:true };

class HaHistory extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({mode:"open"});
    this.cfg = {...DEFAULTS};
    this.events = [];
    this.seen = new Set();
    this.expandedEvents = new Set();
    this.entityModalEvent = null;
    this.enabled = {...DEFAULT_ENABLED};
    this.optionsOpen = false;
    this.storageKey = "ha-history-options";
    this.excludedEntities = new Set();
    this.maxEvents = 10;
    this.loading = false;
    this.lastLoad = 0;
    this.hassRef = null;
    this.unsubscribers = [];
    this._refreshTimer = null;
    this._preview = false;
    this._editMode = false;
  }

  set preview(value) {
    this._preview = Boolean(value);
    this.render();
  }
  get preview() { return this._preview; }

  set editMode(value) {
    this._editMode = Boolean(value);
    this.render();
  }
  get editMode() { return this._editMode; }

  get isEditMode() { return this._preview || this._editMode; }

  setConfig(config) {
    if (!config || typeof config !== "object") throw new Error("Configuration HA-History invalide");
    this.cfg = {...DEFAULTS, ...config};
    try {
      const saved = JSON.parse(localStorage.getItem(this.storageKey) || "null");
      if (saved && typeof saved === "object") {
        this.enabled = {...DEFAULT_ENABLED, ...(saved.enabled || saved)};
        this.excludedEntities = new Set(Array.isArray(saved.excludedEntities) ? saved.excludedEntities : []);
        this.maxEvents = Math.min(30, Math.max(1, Number(saved.maxEvents) || 10));
      }
    } catch (_) {}
    this.cfg.max_events = Math.min(30, Math.max(1, Number(this.maxEvents || this.cfg.max_events) || 10));
    this.maxEvents = this.cfg.max_events;
    this.render();
    if (this.hass) this.load();
  }

  set hass(value) {
    const changedConnection = this.hassRef !== value?.connection;
    this._hass = value;
    if (changedConnection) {
      this.hassRef = value?.connection || null;
      this.unsubscribeAll();
      this.subscribe();
      this.load();
    }
    this.render();
  }
  get hass() { return this._hass; }
  getCardSize() { return 5; }
  static getStubConfig() { return {title:"Historique", max_events:10}; }

  category(entityId, attrs = {}) {
    const domain = String(entityId || "").split(".")[0];
    if (DOMAIN_CATEGORY[domain]) return DOMAIN_CATEGORY[domain];
    if (domain === "binary_sensor" && ["motion","occupancy"].includes(attrs.device_class)) return "motion";
    return null;
  }

  allowedEntities() {
    const states = this.hass?.states || {};
    return new Set(Object.entries(states)
      .filter(([id, state]) => this.category(id, state?.attributes || {}) !== null)
      .map(([id]) => id));
  }

  entityName(id, fallback) {
    return this.hass?.states?.[id]?.attributes?.friendly_name || fallback || id;
  }

  escape(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
    }[char]));
  }

  makeEvent(id, name, message, timestamp, category, detail = "") {
    const time = new Date(timestamp || Date.now()).getTime();
    if (!id || !Number.isFinite(time)) return null;
    const event = {
      id: [id, time, message || ""].join("|"),
      entity: id,
      name: this.entityName(id, name),
      message: message || "Changement d’état",
      detail: detail || "",
      when: time,
      category: category || this.category(id)
    };
    return event.category ? event : null;
  }

  addEvent(event) {
    if (!event || this.excludedEntities.has(event.entity) || this.seen.has(event.id)) return;
    this.seen.add(event.id);
    this.events.push(event);
    this.events.sort((a,b) => b.when - a.when);
    this.events = this.events.slice(0, this.cfg.max_events);
    if (this.seen.size > 1500) this.seen = new Set(this.events.map(item => item.id));
    this.render();
  }

  stateMessage(domain, oldState, newState) {
    if (domain === "light") return newState === "on" ? "allumée" : newState === "off" ? "éteinte" : "état : " + newState;
    if (domain === "switch") return newState === "on" ? "activé" : newState === "off" ? "désactivé" : "état : " + newState;
    if (domain === "person") return "présence : " + newState;
    if (domain === "binary_sensor") return newState === "on" ? "mouvement détecté" : "mouvement terminé";
    if (domain === "automation") return newState === "on" ? "activée" : newState === "off" ? "désactivée" : "état : " + newState;
    if (domain === "script") return newState === "on" ? "démarré" : "terminé";
    return "changement d’état";
  }

  async subscribeOne(eventType, handler) {
    try {
      const unsubscribe = await this.hass.connection.subscribeEvents(handler, eventType);
      if (typeof unsubscribe === "function") this.unsubscribers.push(unsubscribe);
    } catch (error) {
      console.warn("HA-History: abonnement impossible (" + eventType + ")", error);
    }
  }

  subscribe() {
    if (!this.hass?.connection?.subscribeEvents) return;

    this.subscribeOne("state_changed", event => {
      const data = event?.data || {};
      const id = data.entity_id;
      const next = data.new_state;
      const previous = data.old_state;
      if (!id || !next) return;
      const category = this.category(id, next.attributes || {});
      if (!category) return;
      const domain = id.split(".")[0];
      if (previous?.state === next.state) return;
      this.addEvent(this.makeEvent(
        id,
        next.attributes?.friendly_name,
        this.stateMessage(domain, previous?.state, next.state),
        event.time_fired || next.last_changed,
        category
      ));
    });

    this.subscribeOne("automation_triggered", event => {
      const data = event?.data || {};
      if (!data.entity_id) return;
      this.addEvent(this.makeEvent(data.entity_id, data.name, "déclenchée", event.time_fired, "automations"));
    });

    this.subscribeOne("script_started", event => {
      const data = event?.data || {};
      if (!data.entity_id) return;
      this.addEvent(this.makeEvent(data.entity_id, data.name, "démarré", event.time_fired, "automations"));
    });
  }

  unsubscribeAll() {
    this.unsubscribers.forEach(unsubscribe => {
      try { unsubscribe(); } catch (_) {}
    });
    this.unsubscribers = [];
  }

  async load() {
    if (!this.hass?.callApi || this.loading) return;
    this.loading = true;
    this.render();

    const limit = this.cfg.max_events;
    const collected = new Map(this.events.map(event => [event.id, event]));
    let cursor = new Date();
    let windowHours = 1;
    let requests = 0;

    try {
      // Le Logbook exige une date de départ. On remonte donc par fenêtres
      // successives, en élargissant la fenêtre, jusqu'à obtenir 30 événements.
      while (collected.size < limit && requests < 24) {
        const start = new Date(cursor.getTime() - windowHours * 3600000);
        const entries = await this.hass.callApi(
          "GET",
          "logbook/" + encodeURIComponent(start.toISOString()) +
          "?end_time=" + encodeURIComponent(cursor.toISOString())
        );
        requests++;

        if (Array.isArray(entries)) {
          entries.forEach(entry => {
            const id = entry?.entity_id;
            if (!id || this.excludedEntities.has(id)) return;
            const category = this.category(id, this.hass.states?.[id]?.attributes || {});
            if (!category) return;
            const event = this.makeEvent(
              id,
              entry.name,
              category === "automations" ? "Déclenchée" : (entry.message || "Événement"),
              entry.when,
              category,
              category === "automations" ? (entry.message || "") : ""
            );
            if (event) collected.set(event.id, event);
          });
        }

        cursor = start;
        windowHours = Math.min(windowHours * 2, 24 * 365);
        if (!Array.isArray(entries) || entries.length === 0) {
          // Continue à remonter : une période vide ne signifie pas que
          // les événements plus anciens n'existent pas.
          continue;
        }
      }

      // Fusionner les événements reçus en direct pendant le chargement.
      this.events.forEach(event => collected.set(event.id, event));
      this.events = Array.from(collected.values())
        .sort((a, b) => b.when - a.when)
        .slice(0, limit);
      this.seen = new Set(this.events.map(event => event.id));
    } catch (error) {
      console.error("HA-History: chargement du journal impossible", error);
      this.events = Array.from(collected.values())
        .sort((a, b) => b.when - a.when)
        .slice(0, limit);
    } finally {
      this.loading = false;
      this.render();
    }
  }

  saveOptions() {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify({
        enabled: this.enabled,
        excludedEntities: Array.from(this.excludedEntities), maxEvents: this.maxEvents
      }));
    } catch (_) {}
  }

  render() {
    if (!this.shadowRoot) return;
    const visible = this.events
      .filter(event => this.enabled[event.category] !== false && !this.excludedEntities.has(event.entity))
      .slice(0, this.cfg.max_events);

    const optionsHtml = CATEGORIES.map(([id,label,icon]) =>
      '<label class="option"><span class="option-name">' + icon + ' ' + label +
      '</span><input type="checkbox" data-option="' + id + '"' +
      (this.enabled[id] !== false ? ' checked' : '') +
      '><span class="switch"></span></label>'
    ).join("");

    const entityRows = Object.entries(this.hass?.states || {})
      .filter(([id, state]) => this.category(id, state?.attributes || {}) !== null && !this.excludedEntities.has(id))
      .sort((a,b) => this.entityName(a[0]).localeCompare(this.entityName(b[0]), "fr"))
      .map(([id]) => '<div class="entity-row"><span>' + this.escape(this.entityName(id)) +
        '<small>' + this.escape(id) + '</small></span><button class="ban-entity" data-exclude-entity="' +
        this.escape(id) + '" title="Exclure cette entité" aria-label="Exclure cette entité">×</button></div>')
      .join("");
    const excludedHtml = Array.from(this.excludedEntities).sort().map(id =>
      '<div class="excluded-item"><span>' + this.escape(this.entityName(id)) +
      '<small>' + this.escape(id) + '</small></span><button class="remove-exclusion" data-remove-exclusion="' +
      this.escape(id) + '" title="Réintégrer cette entité">×</button></div>'
    ).join("");
    const eventHtml = visible.map((event, index) => {
      const date = new Date(event.when);
      const icon = ICONS[event.category] || "•";
      return '<article><div class="icon">' + icon + '</div><div class="body"><strong>' +
        this.escape(event.name) + '</strong><div>' + this.escape(event.message) +
        '</div><button class="more" data-show-entity="' + index + '">En savoir plus</button></div><time><strong>' +
        date.toLocaleTimeString("fr-FR",{hour:"2-digit",minute:"2-digit",hour12:false}) +
        '</strong><span>' + date.toLocaleDateString("fr-FR",{day:"2-digit",month:"2-digit"}) +
        '</span>' + (this.isEditMode ? '<button class="event-exclude" data-exclude-event="' + index + '" title="Exclure cette entité" aria-label="Exclure cette entité">×</button>' : '') + '</time></article>';
    }).join("");

    this.shadowRoot.innerHTML = `
      <style>
        :host{display:block;color:var(--primary-text-color);font-family:Roboto,Noto,sans-serif}
        ha-card{background:var(--ha-card-background,var(--card-background-color));border-radius:var(--ha-card-border-radius,12px);overflow:hidden}
        header{display:flex;justify-content:space-between;align-items:center;padding:16px;font-size:18px;font-weight:600}
        .actions{display:flex;align-items:center;gap:8px}
        .action{border:0;background:none;color:var(--secondary-text-color);font-size:21px;cursor:pointer;padding:2px 4px}
        .options{margin:0 14px 12px;padding:12px;border:1px solid var(--divider-color);border-radius:12px;background:var(--secondary-background-color)}
        .options-title{font-size:13px;font-weight:600;margin-bottom:8px}
        .setting{display:flex;align-items:center;gap:8px;padding:9px 2px;border-top:1px solid var(--divider-color);font-size:12px}
        .setting label{flex:1}
        .setting input[type=text]{width:62px;box-sizing:border-box;padding:6px 7px;border:1px solid var(--divider-color);border-radius:7px;background:var(--card-background-color);color:var(--primary-text-color);font-size:13px;text-align:center}
        .setting .max-note{color:var(--secondary-text-color);font-size:11px;white-space:nowrap}
        .exclude-area{border-top:1px solid var(--divider-color);margin-top:10px;padding-top:10px}
        .exclude-title{font-size:13px;font-weight:600;margin-bottom:7px}
        .exclude-help{font-size:11px;color:var(--secondary-text-color);margin-bottom:7px}
        .entity-search{box-sizing:border-box;width:100%;margin:0 0 7px;padding:8px 10px;border:1px solid var(--divider-color);border-radius:8px;background:var(--card-background-color);color:var(--primary-text-color);font-size:12px}
        .entity-list{max-height:180px;overflow:auto}
        .entity-row{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 2px;border-top:1px solid var(--divider-color);font-size:12px}
        .entity-row small{display:block;color:var(--secondary-text-color);font-size:10px}
        .ban-entity{border:0;background:none;color:var(--error-color);font-size:23px;font-weight:600;cursor:pointer;padding:2px 8px;line-height:1}
        .excluded-list{margin-top:8px;max-height:130px;overflow:auto}
        .excluded-item{display:flex;justify-content:space-between;align-items:center;padding:6px 2px;border-top:1px solid var(--divider-color);font-size:12px}
        .excluded-item small{display:block;color:var(--secondary-text-color);font-size:10px}
        .remove-exclusion{border:0;background:none;color:var(--error-color);font-size:18px;cursor:pointer}
        .option{display:flex;align-items:center;justify-content:space-between;padding:8px 2px;font-size:13px;cursor:pointer}
        .option+.option{border-top:1px solid var(--divider-color)}
        .option input{position:absolute;opacity:0;width:1px;height:1px}
        .switch{width:36px;height:20px;border-radius:20px;background:var(--disabled-text-color);position:relative;transition:background .15s}
        .switch:after{content:"";position:absolute;width:16px;height:16px;left:2px;top:2px;border-radius:50%;background:white;transition:transform .15s}
        .option input:checked+.switch{background:var(--primary-color)}
        .option input:checked+.switch:after{transform:translateX(16px)}
        section{padding:0 14px 8px}
        article{display:flex;gap:11px;align-items:flex-start;padding:11px 2px;border-top:1px solid var(--divider-color)}
        .icon{width:30px;height:30px;flex:0 0 30px;border-radius:50%;background:var(--secondary-background-color);display:grid;place-items:center}
        .body{min-width:0;flex:1;font-size:13px;overflow-wrap:anywhere}
        .body strong{font-size:14px}.body small{display:block;color:var(--secondary-text-color);font-size:11px;margin-top:3px}
        .more{border:0;background:none;color:var(--primary-color);padding:4px 0 0;font:inherit;font-size:12px;text-decoration:underline;cursor:pointer}
        .event-detail{margin-top:7px;padding:8px;border-left:3px solid var(--primary-color);background:var(--secondary-background-color);border-radius:4px;font-size:12px;overflow-wrap:anywhere}
        .event-detail strong{font-size:12px}.event-detail small{display:block;color:var(--secondary-text-color);margin-top:5px}
        time{display:flex;flex-direction:column;align-items:flex-end;gap:2px;color:var(--secondary-text-color);font-size:11px;white-space:nowrap}
        .event-exclude{border:0;background:none;color:var(--error-color);font-size:22px;font-weight:600;line-height:1;cursor:pointer;padding:3px 5px}
        .entity-modal-backdrop{position:fixed;inset:0;background:rgba(0,0,0,.48);z-index:20;display:flex;align-items:center;justify-content:center;padding:18px}
        .entity-modal{width:min(420px,100%);background:var(--card-background-color);color:var(--primary-text-color);border-radius:14px;padding:18px;box-shadow:0 8px 30px rgba(0,0,0,.3)}
        .modal-head{display:flex;align-items:center;justify-content:space-between;font-size:16px;font-weight:600;margin-bottom:14px}
        .modal-close{border:0;background:none;color:var(--secondary-text-color);font-size:23px;cursor:pointer}
        .entity-id{display:flex;align-items:center;gap:8px;padding:10px;border:1px solid var(--divider-color);border-radius:8px;overflow-wrap:anywhere}
        .entity-id code{flex:1;font-size:13px;white-space:normal;overflow-wrap:anywhere}
        .copy-entity{border:0;border-radius:7px;background:var(--primary-color);color:white;padding:8px 10px;cursor:pointer;font-size:16px}
        .modal-label{font-size:11px;color:var(--secondary-text-color);margin:12px 0 5px}
        .modal-detail{font-size:13px;overflow-wrap:anywhere}
        time strong{font-size:13px;color:var(--primary-text-color)}
        .empty{text-align:center;padding:24px;color:var(--secondary-text-color);font-size:13px}
        .foot{text-align:right;padding:0 16px 12px;color:var(--secondary-text-color);font-size:11px}
      </style>
      <ha-card>
        <header><span>${this.escape(this.cfg.title)}</span><div class="actions">

        </div></header>
        ${this.isEditMode ? '<div class="options"><div class="options-title">Afficher les événements</div>' + optionsHtml + '<div class="setting"><label for="max-events">Nombre d’événements à afficher</label><input id="max-events" class="max-events" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="2" autocomplete="off" value="' + this.cfg.max_events + '"><span class="max-note">Max. 30</span></div>' +
          '<div class="exclude-area"><div class="exclude-title">Exclure des entités précises</div>' +
          '<div class="exclude-help">Clique sur × à droite d’une entité pour l’exclure.</div>' +
          '<input class="entity-search" type="search" placeholder="Rechercher une entité…" aria-label="Rechercher une entité">' +
          '<div class="entity-list">' + (entityRows || '<div class="empty">Aucune entité disponible.</div>') + '</div>' +
          '<div class="excluded-list">' + (excludedHtml || '<div class="empty">Aucune entité exclue.</div>') + '</div></div></div>' : ''}
        <section>${eventHtml || '<div class="empty">' + (this.loading ? "Chargement de l’historique…" : "Aucun événement pour cette catégorie.") + '</div>'}</section>
        <div class="foot">${visible.length} / ${this.cfg.max_events} événements</div>
      </ha-card>
      ${this.entityModalEvent ? '<div class="entity-modal-backdrop" role="presentation"><div class="entity-modal" role="dialog" aria-modal="true" aria-label="Détail de l’entité">' +
        '<div class="modal-head"><span>Détail de l’entité</span><button class="modal-close" aria-label="Fermer">×</button></div>' +
        '<div class="modal-label">Nom</div><div class="modal-detail">' + this.escape(this.entityModalEvent.name || this.entityModalEvent.entity) + '</div>' +
        '<div class="modal-label">Identifiant de l’entité</div><div class="entity-id"><code>' + this.escape(this.entityModalEvent.entity) + '</code><button class="copy-entity" title="Copier l’identifiant" aria-label="Copier l’identifiant">▢</button></div>' +
        (this.entityModalEvent.detail ? '<div class="modal-label">Détail du déclenchement</div><div class="modal-detail">' + this.escape(this.entityModalEvent.detail) + '</div>' : '') +
        '</div></div>' : ''}`;

    this.shadowRoot.querySelectorAll("[data-show-entity]").forEach(button => {
      button.addEventListener("click", () => {
        this.entityModalEvent = visible[Number(button.dataset.showEntity)] || null;
        this.render();
      });
    });
    this.shadowRoot.querySelector(".modal-close")?.addEventListener("click", () => {
      this.entityModalEvent = null;
      this.render();
    });
    this.shadowRoot.querySelector(".entity-modal-backdrop")?.addEventListener("click", event => {
      if (event.target.classList.contains("entity-modal-backdrop")) {
        this.entityModalEvent = null;
        this.render();
      }
    });
    this.shadowRoot.querySelector(".copy-entity")?.addEventListener("click", async () => {
      const id = this.entityModalEvent?.entity;
      if (!id) return;
      try {
        await navigator.clipboard.writeText(id);
        const button = this.shadowRoot.querySelector(".copy-entity");
        if (button) button.textContent = "✓";
      } catch (_) {
        const field = document.createElement("textarea");
        field.value = id;
        this.shadowRoot.appendChild(field);
        field.select();
        try { document.execCommand("copy"); } catch (_) {}
        field.remove();
      }
    });
    this.shadowRoot.querySelectorAll("[data-exclude-event]").forEach(button => {
      button.addEventListener("click", () => {
        const event = visible[Number(button.dataset.excludeEvent)];
        if (!event) return;
        this.excludedEntities.add(event.entity);
        this.events = this.events.filter(item => item.entity !== event.entity);
        this.entityModalEvent = null;
        this.saveOptions();
        this.render();
      });
    });
    this.shadowRoot.querySelectorAll("[data-event-detail]").forEach(button => {
      button.addEventListener("click", () => {
        const event = visible[Number(button.dataset.eventDetail)];
        if (!event) return;
        if (this.expandedEvents.has(event.id)) this.expandedEvents.delete(event.id);
        else this.expandedEvents.add(event.id);
        this.render();
      });
    });
    this.shadowRoot.querySelector(".refresh")?.addEventListener("click", () => this.load());
    this.shadowRoot.querySelector(".pencil")?.addEventListener("click", () => {
      this.optionsOpen = !this.optionsOpen;
      this.render();
    });
    this.shadowRoot.querySelector(".max-events")?.addEventListener("change", event => {
      const field = event.target;
      const parsed = Number.parseInt(field.value, 10);
      this.maxEvents = Number.isFinite(parsed) ? Math.min(30, Math.max(1, parsed)) : 10;
      this.cfg.max_events = this.maxEvents;
      field.value = String(this.maxEvents);
      this.events = this.events.slice(0, this.maxEvents);
      this.saveOptions();
      this.render();
    });
    this.shadowRoot.querySelector(".entity-search")?.addEventListener("input", event => {
      const query = event.target.value.trim().toLocaleLowerCase("fr");
      this.shadowRoot.querySelectorAll(".entity-row").forEach(row => {
        row.hidden = !row.textContent.toLocaleLowerCase("fr").includes(query);
      });
    });
    this.shadowRoot.querySelectorAll("[data-exclude-entity]").forEach(button => {
      button.addEventListener("click", () => {
        const id = button.dataset.excludeEntity;
        this.excludedEntities.add(id);
        this.events = this.events.filter(event => event.entity !== id);
        this.saveOptions();
        this.render();
      });
    });
    this.shadowRoot.querySelectorAll("[data-remove-exclusion]").forEach(button => {
      button.addEventListener("click", () => {
        this.excludedEntities.delete(button.dataset.removeExclusion);
        this.saveOptions();
        this.render();
        this.load();
      });
    });
    this.shadowRoot.querySelectorAll("[data-option]").forEach(input => {
      input.addEventListener("change", () => {
        this.enabled[input.dataset.option] = input.checked;
        this.saveOptions();
        this.render();
      });
    });
  }

  disconnectedCallback() {
    this.unsubscribeAll();
  }
}

if (!customElements.get("ha-history")) customElements.define("ha-history", HaHistory);
window.customCards = window.customCards || [];
if (!window.customCards.some(card => card.type === "ha-history")) {
  window.customCards.push({type:"ha-history", name:"HA-History", description:"Chronologie des événements Home Assistant", preview:true});
}
console.info("%c HA-History %c 1.1.5 ", "color:white;background:#2675bf;font-weight:bold", "color:#2675bf;font-weight:bold");
