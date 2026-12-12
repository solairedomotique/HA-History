/* HA-History 1.0.1 - Solaire-Domotique - MIT */
const DEFAULTS = { title: "Historique", max_events: 30, hours_to_show: 168, show_filters: true };
const FILTERS = [["all","Tout"],["lights","Lumières"],["automations","Automatisations"],["switches","Prises / interrupteurs"],["presence","Présence"],["motion","Mouvements"]];
const DOMAIN_CATEGORY = { light:"lights", switch:"switches", automation:"automations", script:"automations", person:"presence" };
const ICONS = { lights:"💡", automations:"⚙️", switches:"🔌", presence:"👤", motion:"🚶" };

class HaHistory extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({mode:"open"});
    this.cfg = {...DEFAULTS};
    this.events = [];
    this.seen = new Set();
    this.filter = "all";
    this.loading = false;
    this.lastLoad = 0;
    this.hassRef = null;
    this.unsubscribers = [];
    this._refreshTimer = null;
  }

  setConfig(config) {
    if (!config || typeof config !== "object") throw new Error("Configuration HA-History invalide");
    this.cfg = {...DEFAULTS, ...config};
    this.cfg.max_events = Math.min(100, Math.max(1, Number(this.cfg.max_events) || 30));
    this.cfg.hours_to_show = Math.min(8760, Math.max(1, Number(this.cfg.hours_to_show) || 168));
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
  static getStubConfig() { return {title:"Historique", max_events:30, hours_to_show:168}; }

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

  makeEvent(id, name, message, timestamp, category) {
    const time = new Date(timestamp || Date.now()).getTime();
    if (!id || !Number.isFinite(time)) return null;
    const event = {
      id: [id, time, message || ""].join("|"),
      entity: id,
      name: this.entityName(id, name),
      message: message || "Changement d’état",
      when: time,
      category: category || this.category(id)
    };
    return event.category ? event : null;
  }

  addEvent(event) {
    if (!event || this.seen.has(event.id)) return;
    this.seen.add(event.id);
    this.events.push(event);
    this.events.sort((a,b) => b.when - a.when);
    this.events = this.events.slice(0, Math.max(100, this.cfg.max_events * 5));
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
    this.lastLoad = Date.now();
    const end = new Date();
    const start = new Date(end.getTime() - this.cfg.hours_to_show * 3600000);
    const startPath = encodeURIComponent(start.toISOString());
    try {
      const entries = await this.hass.callApi(
        "GET",
        "logbook/" + startPath + "?end_time=" + encodeURIComponent(end.toISOString())
      );
      const allowed = this.allowedEntities();
      if (Array.isArray(entries)) {
        entries.forEach(entry => {
          const id = entry?.entity_id;
          if (!id || !allowed.has(id)) return;
          const category = this.category(id, this.hass.states?.[id]?.attributes || {});
          if (!category) return;
          this.addEvent(this.makeEvent(
            id,
            entry.name,
            entry.message || "Événement",
            entry.when,
            category
          ));
        });
      }
    } catch (error) {
      console.error("HA-History: chargement du journal impossible", error);
    } finally {
      this.loading = false;
      this.render();
    }
  }

  render() {
    if (!this.shadowRoot) return;
    const visible = this.events
      .filter(event => this.filter === "all" || event.category === this.filter)
      .slice(0, this.cfg.max_events);

    const filterHtml = this.cfg.show_filters
      ? FILTERS.map(([id,label]) =>
          '<button class="filter ' + (this.filter === id ? "active" : "") + '" data-filter="' + id + '">' + label + '</button>'
        ).join("")
      : "";

    const eventHtml = visible.map(event => {
      const date = new Date(event.when);
      const icon = ICONS[event.category] || "•";
      return '<article><div class="icon">' + icon + '</div><div class="body"><strong>' +
        this.escape(event.name) + '</strong><div>' + this.escape(event.message) +
        '</div><small>' + this.escape(event.entity) + '</small></div><time><strong>' +
        date.toLocaleTimeString("fr-FR",{hour:"2-digit",minute:"2-digit",hour12:false}) +
        '</strong><span>' + date.toLocaleDateString("fr-FR",{day:"2-digit",month:"2-digit"}) +
        '</span></time></article>';
    }).join("");

    this.shadowRoot.innerHTML = `
      <style>
        :host{display:block;color:var(--primary-text-color);font-family:Roboto,Noto,sans-serif}
        ha-card{background:var(--ha-card-background,var(--card-background-color));border-radius:var(--ha-card-border-radius,12px);overflow:hidden}
        header{display:flex;justify-content:space-between;align-items:center;padding:16px;font-size:18px;font-weight:600}
        .refresh{border:0;background:none;color:var(--secondary-text-color);font-size:22px;cursor:pointer}
        nav{display:flex;gap:6px;overflow-x:auto;padding:0 12px 12px}
        .filter{white-space:nowrap;border:1px solid var(--divider-color);border-radius:18px;padding:5px 10px;background:none;color:var(--primary-text-color);font-size:12px}
        .filter.active{background:var(--primary-color);color:white}
        section{padding:0 14px 8px}
        article{display:flex;gap:11px;align-items:flex-start;padding:11px 2px;border-top:1px solid var(--divider-color)}
        .icon{width:30px;height:30px;flex:0 0 30px;border-radius:50%;background:var(--secondary-background-color);display:grid;place-items:center}
        .body{min-width:0;flex:1;font-size:13px;overflow-wrap:anywhere}
        .body strong{font-size:14px}.body small{display:block;color:var(--secondary-text-color);font-size:11px;margin-top:3px}
        time{display:flex;flex-direction:column;align-items:flex-end;gap:2px;color:var(--secondary-text-color);font-size:11px;white-space:nowrap}
        time strong{font-size:13px;color:var(--primary-text-color)}
        .empty{text-align:center;padding:24px;color:var(--secondary-text-color);font-size:13px}
        .foot{text-align:right;padding:0 16px 12px;color:var(--secondary-text-color);font-size:11px}
      </style>
      <ha-card>
        <header><span>${this.escape(this.cfg.title)}</span><button class="refresh" title="Actualiser" aria-label="Actualiser">↻</button></header>
        <nav>${filterHtml}</nav>
        <section>${eventHtml || '<div class="empty">' + (this.loading ? "Chargement de l’historique…" : "Aucun événement pour cette catégorie.") + '</div>'}</section>
        <div class="foot">${visible.length} / ${this.cfg.max_events} événements</div>
      </ha-card>`;

    this.shadowRoot.querySelectorAll("[data-filter]").forEach(button => {
      button.addEventListener("click", () => { this.filter = button.dataset.filter; this.render(); });
    });
    this.shadowRoot.querySelector(".refresh")?.addEventListener("click", () => this.load());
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
console.info("%c HA-History %c 1.0.1 ", "color:white;background:#2675bf;font-weight:bold", "color:#2675bf;font-weight:bold");
