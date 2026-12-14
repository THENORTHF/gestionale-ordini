// src/components/OrdersDashboard.js
import React, { useState, useEffect } from "react";
import CustomerAutocomplete from "./CustomerAutocomplete";

const API = process.env.REACT_APP_API_URL;

// Ruolo semplice basato sullo username salvato al login.
// Sostituisci con il tuo sistema di auth se ne hai uno.
const isAdmin = () => localStorage.getItem("username") === "admin";

export default function OrdersDashboard() {
  const [cliente, setCliente] = useState("");
  const [customerId, setCustomerId] = useState(null);
  const [quantita, setQuantita] = useState(1);
  const [productTypes, setProductTypes] = useState([]);
  const [tipoSelezionato, setTipoSelezionato] = useState("");
  const [subCategories, setSubCategories] = useState([]);
  const [sottocategoria, setSottocategoria] = useState("");
  const [productOptions, setProductOptions] = useState([]);
  const [selectedOptionIds, setSelectedOptionIds] = useState([]);
  const [minimumArea, setMinimumArea] = useState(2);
  const [altezza, setAltezza] = useState("");
  const [larghezza, setLarghezza] = useState("");
  const [colore, setColore] = useState("");
  const [personalizzazioni, setPersonalizzazioni] = useState("");
  const [telefono, setTelefono] = useState("");
  const [indirizzo, setIndirizzo] = useState("");
  const [prezzoManuale, setPrezzoManuale] = useState(""); // <-- nuovo (solo admin)
  const [ordini, setOrdini] = useState([]);
  const [multiOrdine, setMultiOrdine] = useState(false);

  // Carica tipi prodotto
  useEffect(() => {
    fetch(`${API}/api/product-types`)
      .then(res => res.json())
      .then(data => Array.isArray(data) ? setProductTypes(data) : setProductTypes([]))
      .catch(console.error);
  }, []);

  // Carica sottocategorie al cambio tipo
  useEffect(() => {
    if (!tipoSelezionato) {
      setSubCategories([]);
      setSottocategoria("");
      return;
    }
    fetch(`${API}/api/sub-categories?productTypeId=${tipoSelezionato}`)
      .then(res => res.json())
      .then(data => Array.isArray(data) ? setSubCategories(data) : setSubCategories([]))
      .catch(console.error);
  }, [tipoSelezionato]);

  useEffect(() => {
    if (!tipoSelezionato) { setMinimumArea(2); return; }
    const params = new URLSearchParams({ productTypeId: tipoSelezionato });
    if (sottocategoria) params.set("subCategoryId", sottocategoria);
    if (customerId) params.set("customerId", customerId);
    fetch(`${API}/api/minimum-billables/effective?${params}`)
      .then(res => res.ok ? res.json() : { minAreaSqm: 2 })
      .then(data => setMinimumArea(Number(data.minAreaSqm) || 0))
      .catch(() => setMinimumArea(2));
  }, [tipoSelezionato, sottocategoria, customerId]);

  useEffect(() => {
    setSelectedOptionIds([]);
    if (!tipoSelezionato) return setProductOptions([]);
    const url = new URL(`${API}/api/product-options`);
    url.searchParams.set("productTypeId", tipoSelezionato);
    if (sottocategoria) url.searchParams.set("subCategoryId", sottocategoria);
    if (customerId) url.searchParams.set("customerId", customerId);
    fetch(url.toString())
      .then(res => res.ok ? res.json() : [])
      .then(data => {
        const options = Array.isArray(data) ? data : [];
        setProductOptions(options);
        const defaults = [];
        const seenGroups = new Set();
        options.forEach(option => {
          if (option.selection_mode === "single" && !seenGroups.has(option.group_name)) {
            defaults.push(option.id);
            seenGroups.add(option.group_name);
          }
        });
        setSelectedOptionIds(defaults);
      })
      .catch(() => setProductOptions([]));
  }, [tipoSelezionato, sottocategoria, customerId]);

  // Carica ordini esistenti (facoltativo, per popolare la lista sotto)
  useEffect(() => {
    fetch(`${API}/api/orders`)
      .then(res => res.json())
      .then(data => Array.isArray(data) ? setOrdini(data) : setOrdini([]))
      .catch(console.error);
  }, []);

  // Invia nuovo ordine
  const handleSubmit = async () => {
    if (!cliente.trim() || !tipoSelezionato || !(Number(altezza) > 0) || !(Number(larghezza) > 0) || quantita < 1) {
      alert("Compila almeno cliente, tipo, altezza, larghezza e quantità");
      return;
    }
    try {
      const payload = {
        customerId: customerId,
        customerName: cliente,
        productTypeId: tipoSelezionato,
        subCategoryId: sottocategoria || null,
        heightCm: Number(altezza),
        widthCm: Number(larghezza),
        dimensions: `${Number(altezza)} x ${Number(larghezza)}`,
        color: colore,
        customNotes: personalizzazioni,
        selectedOptionIds,
        quantity: quantita,
        phoneNumber: telefono || null,
        address: indirizzo || null
      };

      // Se admin e compilato, includo manualPrice
      if (isAdmin() && prezzoManuale !== "") {
        payload.manualPrice = Number(prezzoManuale);
      }

      const res = await fetch(`${API}/api/orders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) throw new Error(`Errore ${res.status}`);
      const created = await res.json();

      // Calcolo prezzo effettivo lato FE (perché la POST non ritorna effective_price)
      const effective = created.manual_price != null
        ? Number(created.manual_price)
        : Number(created.price_total || 0);

      setOrdini(prev => [
        { ...created, effective_price: effective }, // arricchito per la lista
        ...prev
      ]);

      // reset campi: logica multi ordine
      if (multiOrdine) {
        setQuantita(1);
        setAltezza("");
        setLarghezza("");
        setPersonalizzazioni("");
        if (isAdmin()) setPrezzoManuale("");
      } else {
        setCliente("");
        setCustomerId(null);
        setQuantita(1);
        setTipoSelezionato("");
        setSottocategoria("");
        setSelectedOptionIds([]);
        setAltezza("");
        setLarghezza("");
        setColore("");
        setPersonalizzazioni("");
        setTelefono("");
        setIndirizzo("");
        if (isAdmin()) setPrezzoManuale("");
      }

      alert(
        `Ordine aggiunto!\nID: ${created.id}\nPrezzo effettivo: €${effective.toFixed(2)}`
      );
    } catch (err) {
      console.error(err);
      alert("Impossibile salvare l'ordine: " + err.message);
    }
  };

  return (
    <div style={{ maxWidth: 600, margin: "auto", padding: 20 }}>
      <h1>Nuovo Ordine</h1>

      <CustomerAutocomplete
        value={cliente}
        onChange={(v) => {
          setCliente(v);
          // se l'utente digita manualmente, non è più una selezione "ufficiale"
          setCustomerId(null);
        }}
        onSelect={(c) => {
          setCustomerId(c.id);
          setTelefono(c.phone_number || "");
          setIndirizzo(c.address || "");
        }}
        placeholder="Nome Cliente"
      />

      <input
        type="number"
        min={1}
        placeholder="Quantità"
        value={quantita}
        onChange={e => setQuantita(Number(e.target.value))}
        style={{ width: "100%", padding: 8, marginBottom: 10 }}
      />

      <select
        value={tipoSelezionato}
        onChange={e => setTipoSelezionato(e.target.value)}
        style={{ width: "100%", padding: 8, marginBottom: 10 }}
      >
        <option value="">Seleziona tipo prodotto</option>
        {productTypes.map(pt => (
          <option key={pt.id} value={pt.id}>{pt.name}</option>
        ))}
      </select>

      {subCategories.length > 0 && (
        <select
          value={sottocategoria}
          onChange={e => setSottocategoria(e.target.value)}
          style={{ width: "100%", padding: 8, marginBottom: 10 }}
        >
          <option value="">Seleziona sottocategoria</option>
          {subCategories.map(sc => (
            <option key={sc.id} value={sc.id}>{sc.name}</option>
          ))}
        </select>
      )}

      <div style={{ display: "flex", gap: 10 }}>
        <input
          type="number"
          min="0.1"
          step="0.1"
          placeholder="Altezza (cm)"
          value={altezza}
          onChange={e => setAltezza(e.target.value)}
          style={{ width: "50%", padding: 8, marginBottom: 10 }}
        />
        <input
          type="number"
          min="0.1"
          step="0.1"
          placeholder="Larghezza (cm)"
          value={larghezza}
          onChange={e => setLarghezza(e.target.value)}
          style={{ width: "50%", padding: 8, marginBottom: 10 }}
        />
      </div>
      {altezza && larghezza && Number(altezza) > 0 && Number(larghezza) > 0 && (
        <p style={{ margin: "0 0 12px", color: "#555" }}>
          Superficie effettiva: {((Number(altezza) * Number(larghezza)) / 10000).toFixed(2)} m² · minimo: {Number(minimumArea).toFixed(2)} m² · superficie fatturabile: {Math.max((Number(altezza) * Number(larghezza)) / 10000, Number(minimumArea)).toFixed(2)} m² per pezzo
        </p>
      )}

      {productOptions.length > 0 && (
        <fieldset style={{ border: "1px solid #ddd", borderRadius: 8, padding: 12, margin: "0 0 12px" }}>
          <legend>Opzioni prodotto</legend>
          {[...new Set(productOptions.map(option => option.group_name))].map(group => (
            <div key={group} style={{ marginBottom: 10 }}>
              <strong>{group}</strong>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "6px 16px", marginTop: 4 }}>
                {productOptions.filter(option => option.group_name === group).map(option => {
                  const checked = selectedOptionIds.includes(option.id);
                  const label = option.effective_price_mode === "per_sqm"
                    ? `+€${Number(option.effective_amount).toFixed(2)}/m²`
                    : option.effective_price_mode === "percent"
                      ? `+${Number(option.effective_amount)}%`
                      : `+€${Number(option.effective_amount).toFixed(2)}`;
                  return (
                    <label key={option.id} style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={event => {
                          setSelectedOptionIds(current => {
                            if (!event.target.checked) return current.filter(id => id !== option.id);
                            if (option.selection_mode === "single") {
                              const sameGroupIds = productOptions
                                .filter(item => item.group_name === option.group_name && item.selection_mode === "single")
                                .map(item => item.id);
                              return [...current.filter(id => !sameGroupIds.includes(id)), option.id];
                            }
                            return current.includes(option.id) ? current : [...current, option.id];
                          });
                        }}
                      />
                      {option.name} <small style={{ opacity: 0.7 }}>{label}</small>
                    </label>
                  );
                })}
              </div>
            </div>
          ))}
        </fieldset>
      )}

      <input
        placeholder="Colore"
        value={colore}
        onChange={e => setColore(e.target.value)}
        style={{ width: "100%", padding: 8, marginBottom: 10 }}
      />

      <input
        placeholder="Personalizzazioni"
        value={personalizzazioni}
        onChange={e => setPersonalizzazioni(e.target.value)}
        style={{ width: "100%", padding: 8, marginBottom: 10 }}
      />

      <input
        placeholder="Telefono (opzionale)"
        value={telefono}
        onChange={e => setTelefono(e.target.value)}
        style={{ width: "100%", padding: 8, marginBottom: 10 }}
      />

      <input
        placeholder="Indirizzo (opzionale)"
        value={indirizzo}
        onChange={e => setIndirizzo(e.target.value)}
        style={{ width: "100%", padding: 8, marginBottom: 10 }}
      />

      {/* Prezzo manuale (solo admin) */}
      {isAdmin() && (
        <div style={{ marginBottom: 12 }}>
          <label style={{ display: "block", marginBottom: 6 }}>
            Prezzo manuale (€) — opzionale
          </label>
          <input
            type="number"
            step="0.01"
            min="0"
            placeholder="lascia vuoto per calcolo automatico"
            value={prezzoManuale}
            onChange={e => setPrezzoManuale(e.target.value)}
            style={{ width: "100%", padding: 8 }}
          />
        </div>
      )}

      {/* Checkbox Multi Ordine */}
      <label style={{ display: 'block', marginBottom: 20 }}>
        <input
          type="checkbox"
          checked={multiOrdine}
          onChange={e => setMultiOrdine(e.target.checked)}
          style={{ marginRight: 8 }}
        />
        Multi ordine per stesso cliente/prodotto
      </label>

      <button
        onClick={handleSubmit}
        style={{ padding: 10, width: "100%", marginBottom: 20 }}
      >
        Salva Ordine
      </button>

      <h2>Ordini Salvati</h2>
      <ul style={{ listStyle: "none", paddingLeft: 0 }}>
        {ordini.map(o => {
          const effective = o.effective_price != null
            ? Number(o.effective_price)
            : Number((o.manual_price ?? o.price_total) || 0);

          return (
            <li
              key={o.id}
              style={{ border: "1px solid #ccc", padding: 10, marginBottom: 10 }}
            >
              <strong>ID {o.id}</strong> – Cliente: {o.customer_name}
              {o.phone_number && ` – Tel: ${o.phone_number}`}
              {o.address && ` – Ind: ${o.address}`}
              {o.product_type_name && ` – Tipo: ${o.product_type_name}`}
              {o.sub_category_name && ` (${o.sub_category_name})`} – Qty: {o.quantity}
              <br />
              Colore: {o.color} – Dim: {o.dimensions}
              {o.pricing_breakdown && Number.isFinite(Number(o.pricing_breakdown.actualAreaSqm)) && (
                <><br />Effettivi: {Number(o.pricing_breakdown.actualAreaSqm).toFixed(2)} m² · Fatturabili: {Number(o.pricing_breakdown.billableAreaSqm || 0).toFixed(2)} m² (minimo {Number(o.pricing_breakdown.minimumAreaSqm || 2).toFixed(2)} m²)</>
              )}
              <br />
              Note: {o.custom_notes}
              {Array.isArray(o.product_options) && o.product_options.length > 0 && (
                <>
                  <br />
                  Opzioni: {o.product_options.map(option => `${option.groupName || option.group_name}: ${option.name}`).join(" · ")}
                </>
              )}
              <br />
              {o.manual_price != null && (
                <span><strong>Prezzo manuale:</strong> €{Number(o.manual_price).toFixed(2)} – </span>
              )}
              <strong>Prezzo effettivo:</strong> €{effective.toFixed(2)}
              {o.manual_price == null && (
                <span> <em>(calcolato: €{Number(o.price_total || 0).toFixed(2)})</em></span>
              )}
              <div style={{ marginTop: 8 }}>
                <button onClick={() => window.print()} style={{ marginRight: 8 }}>
                  Stampa
                </button>
                <button onClick={async () => {
                  await fetch(`${API}/api/orders/${o.id}`, { method: 'DELETE' });
                  setOrdini(prev => prev.filter(x => x.id !== o.id));
                }}>
                  Elimina
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
