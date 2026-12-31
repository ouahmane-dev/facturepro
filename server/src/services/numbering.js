export const PREFIXES = {
  facture: 'FAC', devis: 'DEV', proforma: 'PRO', bl: 'BL', avoir: 'AV', bc: 'BC', br: 'BR',
};

export async function nextNumber(tx, type, year, prefixes = {}) {
  const prefix = prefixes[type] || PREFIXES[type] || 'DOC';
  const y = Number(year);
  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      const seq = await tx.numberSequence.upsert({
        where: { type_year: { type, year: y } },
        create: { type, year: y, lastValue: 1 },
        update: { lastValue: { increment: 1 } },
      });
      return `${prefix}-${y}-${String(seq.lastValue).padStart(4, '0')}`;
    } catch (e) {
      if (attempt === 4) throw e;
      await new Promise((r) => setTimeout(r, 25 * (attempt + 1)));
    }
  }
  throw new Error('Numérotation indisponible.');
}

export async function nextMovementNumber(tx, year) {
  const y = Number(year);
  const seq = await tx.numberSequence.upsert({
    where: { type_year: { type: 'mvt', year: y } },
    create: { type: 'mvt', year: y, lastValue: 1 },
    update: { lastValue: { increment: 1 } },
  });
  return `MVT-${y}-${String(seq.lastValue).padStart(4, '0')}`;
}

export async function syncSequences(tx) {
  const docs = await tx.document.findMany({ select: { number: true, type: true } });
  const max = {};
  docs.forEach((d) => {
    const m = /^([A-Z]+)-(\d{4})-(\d+)$/.exec(d.number || '');
    if (!m) return;
    const key = `${d.type}|${m[2]}`;
    max[key] = Math.max(max[key] || 0, Number(m[3]));
  });
  for (const [key, value] of Object.entries(max)) {
    const [type, year] = key.split('|');
    await tx.numberSequence.upsert({
      where: { type_year: { type, year: Number(year) } },
      create: { type, year: Number(year), lastValue: value },
      update: { lastValue: { set: value } },
    });
  }
}