import React, { useCallback, useEffect, useState } from "react";

const API = process.env.REACT_APP_API_URL;
const field = { padding: 8, minWidth: 150 };
const box = { border: "1px solid #ddd", borderRadius: 10, padding: 14, marginBottom: 16 };

async function request(path, options) {
  const response = await fetch(`${API}${path}`, options);
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error || `Errore ${response.status}`);
  }
  return response.status === 204 ? null : response.json();
}

export default function PricingPanel({ initialCustomerId = "" }) {
  const [customers, setCustomers] = useState([]);
  const [types, setTypes] = useState([]);
  const [priceSubs, setPriceSubs] = useState([]);
  const [optionSubs, setOptionSubs] = useState([]);
  const [basePrices, setBasePrices] = useState([]);
  const [minimumRules, setMinimumRules] = useState([]);
  const [subcategoryNames, setSubcategoryNames] = useState({});
  const [discounts, setDiscounts] = useState([]);
  const [options, setOptions] = useState([]);
  const [message, setMessage] = useState("");

  const [priceCustomer, setPriceCustomer] = useState("");
  const [priceType, setPriceType] = useState("");
  const [priceSub, setPriceSub] = useState("");
  const [price, setPrice] = useState("");
  const [basePriceMode, setBasePriceMode] = useState("per_sqm");

  const [discountCustomer, setDiscountCustomer] = useState("");
  const [discountType, setDiscountType] = useState("");
  const [discountSub, setDiscountSub] = useState("");
  const [discount, setDiscount] = useState("");
  const [discountSubs, setDiscountSubs] = useState([]);

  const [optionType, setOptionType] = useState("");
  const [optionSub, setOptionSub] = useState("");
  const [optionGroup, setOptionGroup] = useState("");
  const [optionName, setOptionName] = useState("");
  const [optionKind, setOptionKind] = useState("option");
  const [optionSelectionMode, setOptionSelectionMode] = useState("single");
  const [optionMode, setOptionMode] = useState("per_sqm");
  const [optionAmount, setOptionAmount] = useState("0");
  const [minimumCustomer, setMinimumCustomer] = useState("");
  const [minimumType, setMinimumType] = useState("");
  const [minimumSub, setMinimumSub] = useState("");
  const [minimumSubs, setMinimumSubs] = useState([]);
  const [minimumArea, setMinimumArea] = useState("2");

  const [optionCustomer, setOptionCustomer] = useState("");
  const [optionPriceId, setOptionPriceId] = useState("");
  const [optionPriceMode, setOptionPriceMode] = useState("per_sqm");
  const [optionPriceAmount, setOptionPriceAmount] = useState("0");

  const loadMain = useCallback(async () => {
    try {
      const [cs, ts, ps, ds, ms] = await Promise.all([
        request("/api/customers"), request("/api/product-types"),
        request("/api/price-lists"), request("/api/customer-discounts"),
        request("/api/minimum-billables")
      ]);
      setCustomers(Array.isArray(cs) ? cs : []);
      setTypes(Array.isArray(ts) ? ts : []);
      setBasePrices(Array.isArray(ps) ? ps : []);
      setDiscounts(Array.isArray(ds) ? ds : []);
      setMinimumRules(Array.isArray(ms) ? ms : []);
      const fetchedSubs = await Promise.all((Array.isArray(ts) ? ts : []).map(async type => {
        const rows = await request(`/api/sub-categories?productTypeId=${type.id}`).catch(() => []);
        return Array.isArray(rows) ? rows : [];
      }));
      setSubcategoryNames(Object.fromEntries(fetchedSubs.flat().map(sub => [String(sub.id), sub.name])));
    } catch (error) { setMessage(error.message); }
  }, []);

  useEffect(() => { loadMain(); }, [loadMain]);
  useEffect(() => {
    if (!initialCustomerId) return;
    const id = String(initialCustomerId);
    setPriceCustomer(id);
    setDiscountCustomer(id);
    setOptionCustomer(id);
  }, [initialCustomerId]);

  const loadSubs = async (typeId, setter) => {
    if (!typeId) { setter([]); return; }
    try {
      const data = await request(`/api/sub-categories?productTypeId=${typeId}`);
      setter(Array.isArray(data) ? data : []);
    } catch (error) { setMessage(error.message); }
  };

  const loadOptions = useCallback(async () => {
    if (!optionType) { setOptions([]); return; }
    try {
      const params = new URLSearchParams({ productTypeId: optionType });
      if (optionSub) params.set("subCategoryId", optionSub);
      if (optionCustomer) params.set("customerId", optionCustomer);
      const data = await request(`/api/product-options?${params}`);
      setOptions(Array.isArray(data) ? data : []);
    } catch (error) { setMessage(error.message); }
  }, [optionType, optionSub, optionCustomer]);

  useEffect(() => { loadOptions(); }, [loadOptions]);

  const customerName = id => customers.find(c => String(c.id) === String(id))?.name || "Listino base";
  const typeName = id => types.find(t => String(t.id) === String(id))?.name || "—";
  const minimumFor = row => {
    const applicable = minimumRules.filter(rule =>
      (rule.customer_id == null || String(rule.customer_id) === String(row.customer_id)) &&
      (rule.product_type_id == null || String(rule.product_type_id) === String(row.product_type_id)) &&
      (rule.sub_category_id == null || String(rule.sub_category_id) === String(row.sub_category_id))
    );
    const score = rule => (rule.customer_id != null ? 4 : 0) + (rule.product_type_id != null ? 2 : 0) + (rule.sub_category_id != null ? 1 : 0);
    applicable.sort((a, b) => score(b) - score(a));
    return Number(applicable[0]?.min_area_sqm ?? 2);
  };
  const savePrice = async () => {
    if (!priceType || !price || !Number.isFinite(Number(price))) return setMessage("Inserisci tipo e prezzo al m².");
    try {
      await request("/api/price-lists", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customerId: priceCustomer || null, productTypeId: priceType, subCategoryId: priceSub || null, pricePerSqm: Number(price), priceMode: basePriceMode }) });
      setMessage("Prezzo salvato."); setPrice(""); await loadMain();
    } catch (error) { setMessage(error.message); }
  };

  const saveMinimum = async () => {
    if (!minimumArea || !Number.isFinite(Number(minimumArea)) || Number(minimumArea) < 0) return setMessage("Inserisci un minimo fatturabile valido in m².");
    try {
      await request("/api/minimum-billables", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customerId: minimumCustomer || null, productTypeId: minimumType || null, subCategoryId: minimumSub || null, minAreaSqm: Number(minimumArea) }) });
      setMessage("Minimo fatturabile salvato."); await loadMain();
    } catch (error) { setMessage(error.message); }
  };

  const removeMinimum = async id => { try { await request(`/api/minimum-billables/${id}`, { method: "DELETE" }); await loadMain(); } catch (error) { setMessage(error.message); } };

  const saveDiscount = async () => {
    if (!discountCustomer || !discount || !Number.isFinite(Number(discount))) return setMessage("Seleziona un cliente e inserisci la percentuale di sconto.");
    try {
      await request("/api/customer-discounts", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customerId: discountCustomer, productTypeId: discountType || null, subCategoryId: discountSub || null, discountPercent: Number(discount) }) });
      setMessage("Sconto cliente salvato."); setDiscount(""); await loadMain();
    } catch (error) { setMessage(error.message); }
  };

  const createOption = async () => {
    if (!optionType || !optionName.trim()) return setMessage("Seleziona il prodotto e scrivi il nome dell'opzione.");
    try {
      await request("/api/product-options", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productTypeId: optionType, subCategoryId: optionSub || null, groupName: optionGroup || "Altre opzioni", name: optionName.trim(), kind: optionKind, selectionMode: optionSelectionMode, priceMode: optionMode, amount: Number(optionAmount) || 0 }) });
      setMessage("Opzione aggiunta al prodotto."); setOptionName(""); await loadOptions();
    } catch (error) { setMessage(error.message); }
  };

  const saveOptionPrice = async () => {
    if (!optionCustomer || !optionPriceId || !Number.isFinite(Number(optionPriceAmount))) return setMessage("Seleziona cliente e opzione e indica la tariffa.");
    try {
      await request("/api/customer-option-prices", { method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customerId: optionCustomer, productOptionId: optionPriceId, priceMode: optionPriceMode, amount: Number(optionPriceAmount) }) });
      setMessage("Tariffa dell'opzione salvata per il cliente."); await loadOptions();
    } catch (error) { setMessage(error.message); }
  };

  const removeDiscount = async id => { try { await request(`/api/customer-discounts/${id}`, { method: "DELETE" }); await loadMain(); } catch (error) { setMessage(error.message); } };
  const removeOption = async id => {
    if (!window.confirm("Eliminare questa opzione da tutti i nuovi ordini?")) return;
    try { await request(`/api/product-options/${id}`, { method: "DELETE" }); await loadOptions(); }
    catch (error) { setMessage(error.message); }
  };

  const typeSelect = (value, onChange, label) => (
    <select value={value} onChange={onChange} style={field} aria-label={label}>
      <option value="">{label}</option>{types.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
    </select>
  );
  const customerSelect = (value, onChange, label, allowBase = false) => (
    <select value={value} onChange={onChange} style={field} aria-label={label}>
      <option value="">{allowBase ? "Tutti i clienti (prezzo base)" : label}</option>
      {customers.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
    </select>
  );

  return <div>
    <h2>Listino e condizioni cliente</h2>
    <p>Il listino base vale per tutti. Puoi inserire un prezzo specifico per un cliente; gli sconti hanno priorità dalla sottocategoria alla categoria e infine a tutti i prodotti.</p>
    {message && <div role="status" style={{ ...box, background: "#f6fbff", marginBottom: 12 }}>{message}</div>}

    <section style={box}>
      <h3>Prezzi base e prezzi specifici cliente</h3>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        {customerSelect(priceCustomer, e => setPriceCustomer(e.target.value), "Cliente", true)}
        {typeSelect(priceType, e => { setPriceType(e.target.value); setPriceSub(""); loadSubs(e.target.value, setPriceSubs); }, "Tipo prodotto")}
        <select value={priceSub} onChange={e => setPriceSub(e.target.value)} style={field}>
          <option value="">Tutte le sottocategorie</option>{priceSubs.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <select value={basePriceMode} onChange={e => setBasePriceMode(e.target.value)} style={field}>
          <option value="per_sqm">Prezzo al m²</option><option value="fixed">Prezzo a pezzo</option>
        </select>
        <input type="number" min="0" step="0.01" placeholder={basePriceMode === "per_sqm" ? "Prezzo €/m²" : "Prezzo €/pezzo"} value={price} onChange={e => setPrice(e.target.value)} style={field} />
        <button onClick={savePrice}>Salva prezzo</button>
      </div>
      <ul>{basePrices.map(row => <li key={row.id}>{customerName(row.customer_id)} · {typeName(row.product_type_id)} · {row.sub_category_id ? subcategoryNames[String(row.sub_category_id)] || "Sottocategoria" : "tutte le sottocategorie"}: €{Number(row.price_per_sqm).toFixed(2)}{row.price_mode === "fixed" ? "/pezzo" : "/m²"} · minimo {minimumFor(row).toFixed(2)} m²</li>)}</ul>
    </section>

    <section style={box}>
      <h3>Minimo fatturabile (m²)</h3>
      <p>Il valore iniziale è 2 m² per tutti. Puoi sostituirlo per un prodotto, una sottocategoria o un singolo cliente.</p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        {customerSelect(minimumCustomer, e => setMinimumCustomer(e.target.value), "Cliente", true)}
        <select value={minimumType} onChange={e => { setMinimumType(e.target.value); setMinimumSub(""); loadSubs(e.target.value, setMinimumSubs); }} style={field}>
          <option value="">Tutti i prodotti</option>{types.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
        <select value={minimumSub} onChange={e => setMinimumSub(e.target.value)} style={field} disabled={!minimumType}>
          <option value="">Tutte le sottocategorie</option>{minimumSubs.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <input type="number" min="0" step="0.01" value={minimumArea} onChange={e => setMinimumArea(e.target.value)} style={{ ...field, minWidth: 120 }} aria-label="Minimo fatturabile in m²" />
        <span style={{ alignSelf: "center" }}>m²</span>
        <button onClick={saveMinimum}>Salva minimo</button>
      </div>
      <ul>{minimumRules.map(row => <li key={row.id}>
        {row.customer_name || "Tutti i clienti"} · {row.product_type_name || "Tutti i prodotti"}{row.sub_category_name ? ` · ${row.sub_category_name}` : ""}: minimo {Number(row.min_area_sqm).toFixed(2)} m²
        <button onClick={() => removeMinimum(row.id)} style={{ marginLeft: 6 }}>Elimina</button>
      </li>)}</ul>
    </section>

    <section style={box}>
      <h3>Sconti del cliente</h3>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        {customerSelect(discountCustomer, e => setDiscountCustomer(e.target.value), "Seleziona cliente")}
        {typeSelect(discountType, e => { setDiscountType(e.target.value); setDiscountSub(""); loadSubs(e.target.value, setDiscountSubs); }, "Tutti i prodotti / categoria")}
        <select value={discountSub} onChange={e => setDiscountSub(e.target.value)} style={field} disabled={!discountType}>
          <option value="">Intera categoria</option>{discountSubs.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <input type="number" min="0" max="100" step="0.1" placeholder="Sconto %" value={discount} onChange={e => setDiscount(e.target.value)} style={{ ...field, minWidth: 100 }} />
        <button onClick={saveDiscount}>Salva sconto</button>
      </div>
      <ul>{discounts.map(row => <li key={row.id}>{row.customer_name} · {row.product_type_name || "Tutti i prodotti"}{row.sub_category_name ? ` · ${row.sub_category_name}` : ""}: {Number(row.discount_percent)}% <button onClick={() => removeDiscount(row.id)} aria-label="Elimina sconto">×</button></li>)}</ul>
    </section>

    <section style={box}>
      <h3>Opzioni selezionabili nel nuovo ordine</h3>
      <p>Usa lo stesso gruppo per alternative come tipo rete o binario; le opzioni sono mostrate a quadratino nell'ordine. La maggiorazione cliente può essere diversa dal valore base, compreso €0.</p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 10 }}>
        {typeSelect(optionType, e => { setOptionType(e.target.value); setOptionSub(""); loadSubs(e.target.value, setOptionSubs); }, "Tipo prodotto")}
        <select value={optionSub} onChange={e => setOptionSub(e.target.value)} style={field}>
          <option value="">Tutte le sottocategorie</option>{optionSubs.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <input placeholder="Gruppo (es. Tipo rete)" value={optionGroup} onChange={e => setOptionGroup(e.target.value)} style={field} />
        <input placeholder="Voce (es. Rete alluminio)" value={optionName} onChange={e => setOptionName(e.target.value)} style={field} />
        <select value={optionKind} onChange={e => setOptionKind(e.target.value)} style={field}>
          <option value="option">Opzione</option><option value="color">Colore</option><option value="work">Lavorazione</option>
        </select>
        <select value={optionSelectionMode} onChange={e => setOptionSelectionMode(e.target.value)} style={field}>
          <option value="single">Una scelta nel gruppo</option><option value="multiple">Più scelte nel gruppo</option>
        </select>
        <select value={optionMode} onChange={e => setOptionMode(e.target.value)} style={field}>
          <option value="per_sqm">€/m²</option><option value="fixed">€ a pezzo</option><option value="percent">Percentuale %</option>
        </select>
        <input type="number" min="0" step="0.01" placeholder="Maggiorazione" value={optionAmount} onChange={e => setOptionAmount(e.target.value)} style={{ ...field, minWidth: 120 }} />
        <button onClick={createOption}>Aggiungi voce</button>
      </div>
      {optionType && <ul>{options.map(option => <li key={option.id} style={{ marginBottom: 6 }}>
        <strong>{option.group_name}:</strong> {option.name} · +{option.effective_price_mode === "per_sqm" ? `€${Number(option.effective_amount).toFixed(2)}/m²` : option.effective_price_mode === "percent" ? `${Number(option.effective_amount)}%` : `€${Number(option.effective_amount).toFixed(2)}`} 
        <button onClick={() => removeOption(option.id)} style={{ marginLeft: 6 }}>Elimina</button>
      </li>)}</ul>}
    </section>

    <section style={box}>
      <h3>Maggiorazioni delle opzioni per cliente</h3>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        {customerSelect(optionCustomer, e => setOptionCustomer(e.target.value), "Seleziona cliente")}
        <select value={optionPriceId} onChange={e => setOptionPriceId(e.target.value)} style={field} disabled={!optionCustomer || !optionType}>
          <option value="">Seleziona opzione</option>{options.map(o => <option key={o.id} value={o.id}>{o.group_name} · {o.name}</option>)}
        </select>
        <select value={optionPriceMode} onChange={e => setOptionPriceMode(e.target.value)} style={field}>
          <option value="per_sqm">€/m²</option><option value="fixed">€ a pezzo</option><option value="percent">Percentuale %</option>
        </select>
        <input type="number" min="0" step="0.01" value={optionPriceAmount} onChange={e => setOptionPriceAmount(e.target.value)} style={{ ...field, minWidth: 110 }} />
        <button onClick={saveOptionPrice}>Salva per cliente</button>
      </div>
      <small>Per esempio: “Rete alluminio” può costare +€3/m² di base e +€0/m² a un cliente selezionato.</small>
    </section>
  </div>;
}
