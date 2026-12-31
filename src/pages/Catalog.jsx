import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Icon from '../components/ui/Icons';
import Modal from '../components/ui/Modal';
import Input from '../components/ui/Input';
import Badge from '../components/ui/Badge';
import { CATALOG_CATEGORIES } from '../constants';
import { formatMoney } from '../utils/format';

const CATEGORY_TONES = {
  Développement: 'info', Maintenance: 'success', SEO: 'warning',
  Design: 'danger', Hébergement: 'neutral', Conseil: 'success',
};

export default function Catalog() {
  const { catalog, settings, addCatalogItem, updateCatalogItem, deleteCatalogItem, reorderCatalog } = useApp();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('all');
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({ label: '', price: 0, category: CATALOG_CATEGORIES[0] });
  const [errors, setErrors] = useState({});
  const dragIndex = useRef(null);
  const [overIndex, setOverIndex] = useState(null);

  const categories = useMemo(
    () => [...new Set([...CATALOG_CATEGORIES, ...catalog.map((c) => c.category)])],
    [catalog]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return catalog.filter((c) =>
      (category === 'all' || c.category === category) &&
      (!needle || c.label.toLowerCase().includes(needle)));
  }, [catalog, q, category]);

  const openCreate = () => { setForm({ label: '', price: 0, category: CATALOG_CATEGORIES[0] }); setErrors({}); setModal({ mode: 'create' }); };
  const openEdit = (item) => { setForm({ label: item.label, price: item.price, category: item.category }); setErrors({}); setModal({ mode: 'edit', item }); };

  const submit = () => {
    const errs = {};
    if (!form.label.trim()) errs.label = 'Désignation requise.';
    if (!(+form.price > 0)) errs.price = 'Prix supérieur à 0 requis.';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    const data = { label: form.label.trim(), price: +form.price, category: form.category };
    if (modal.mode === 'edit') updateCatalogItem(modal.item.id, data);
    else addCatalogItem(data);
    setModal(null);
  };

  const createInvoiceWith = (item) =>
    navigate('/factures/nouvelle', { state: { lines: [{ label: item.label, price: item.price, qty: 1, remise: 0 }] } });

  const move = (from, to) => {
    if (to < 0 || to >= catalog.length || from === to) return;
    const next = [...catalog];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    reorderCatalog(next);
  };

  const isDraggable = category === 'all' && !q.trim();

  return (
    <div className="stack-lg">
      <div className="toolbar">
        <div className="search-box">
          <Icon name="search" size={16} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher une prestation…" />
        </div>
        <Button icon="plus" onClick={openCreate}>Nouvelle prestation</Button>
      </div>

      <div className="view-chips">
        <button type="button" className={`chip ${category === 'all' ? 'active' : ''}`} onClick={() => setCategory('all')}>Toutes</button>
        {categories.map((c) => (
          <button key={c} type="button" className={`chip ${category === c ? 'active' : ''}`} onClick={() => setCategory(c)}>{c}</button>
        ))}
      </div>

      <Card bodyClass="no-pad">
        <div className="catalog-list">
          {filtered.map((item) => {
            const idx = catalog.indexOf(item);
            return (
              <div key={item.id}
                className={`catalog-row ${overIndex === idx ? 'drag-over' : ''}`}
                onDragOver={(e) => { if (isDraggable) { e.preventDefault(); setOverIndex(idx); } }}
                onDragLeave={() => setOverIndex((v) => (v === idx ? null : v))}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragIndex.current !== null) move(dragIndex.current, idx);
                  dragIndex.current = null; setOverIndex(null);
                }}>
                <button type="button" className="drag-handle" draggable={isDraggable}
                  title={isDraggable ? 'Glisser pour réordonner' : 'Réordonnancement disponible sans filtre'}
                  onDragStart={(e) => { dragIndex.current = idx; e.dataTransfer.effectAllowed = 'move'; }}
                  onDragEnd={() => { dragIndex.current = null; setOverIndex(null); }}>
                  <Icon name="grip" size={15} />
                </button>
                <div className="catalog-label">
                  <strong>{item.label}</strong>
                  <Badge tone={CATEGORY_TONES[item.category] || 'neutral'} dot={false}>{item.category}</Badge>
                </div>
                <span className="num strong">{formatMoney(item.price, settings.currency)}</span>
                <span className="line-tools">
                  <button type="button" className="icon-btn" title="Monter" disabled={!isDraggable || idx === 0} onClick={() => move(idx, idx - 1)}><Icon name="up" size={14} /></button>
                  <button type="button" className="icon-btn" title="Descendre" disabled={!isDraggable || idx === catalog.length - 1} onClick={() => move(idx, idx + 1)}><Icon name="down" size={14} /></button>
                  <button type="button" className="icon-btn" title="Utiliser dans une facture" onClick={() => createInvoiceWith(item)}><Icon name="plus" size={15} /></button>
                  <button type="button" className="icon-btn" title="Modifier" onClick={() => openEdit(item)}><Icon name="edit" size={15} /></button>
                  <button type="button" className="icon-btn danger" title="Supprimer" onClick={() => deleteCatalogItem(item.id)}><Icon name="trash" size={15} /></button>
                </span>
              </div>
            );
          })}
        </div>
        {filtered.length === 0 && (
          <div className="empty">
            <Icon name="book" size={28} />
            <p>Aucune prestation trouvée.</p>
            <Button icon="plus" onClick={openCreate}>Ajouter au catalogue</Button>
          </div>
        )}
      </Card>
      <p className="muted catalog-hint">
        <Icon name="grip" size={14} /> Astuce : les prestations du catalogue sont proposées automatiquement
        lors de la saisie des lignes de facture, avec prix pré-rempli.
      </p>

      <Modal open={Boolean(modal)} onClose={() => setModal(null)}
        title={modal?.mode === 'edit' ? 'Modifier la prestation' : 'Nouvelle prestation'}
        footer={
          <>
            <Button variant="ghost" onClick={() => setModal(null)}>Annuler</Button>
            <Button icon="check" onClick={submit}>Enregistrer</Button>
          </>
        }>
        <div className="stack-md">
          <Input label="Désignation *" value={form.label} error={errors.label} autoFocus
            onChange={(e) => setForm((f) => ({ ...f, label: e.target.value }))}
            placeholder="Développement site vitrine (forfait)" />
          <div className="form-grid">
            <Input label={`Prix unitaire (${settings.currency}) *`} type="number" min="0" step="0.01"
              value={form.price} error={errors.price}
              onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))} />
            <Input label="Catégorie" value={form.category} list="catalog-categories"
              onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))} />
          </div>
          <datalist id="catalog-categories">
            {categories.map((c) => <option key={c} value={c} />)}
          </datalist>
        </div>
      </Modal>
    </div>
  );
}