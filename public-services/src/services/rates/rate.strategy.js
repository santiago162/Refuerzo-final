const rates = Object.freeze({
  Acueducto: 2800,
  'Energía': 920,
  Gas: 1450
});

function calculateRate(type) {
  if (!Object.prototype.hasOwnProperty.call(rates, type)) {
    throw Object.assign(new Error('Tipo de servicio no permitido'), { status: 400 });
  }
  return rates[type];
}

module.exports = { calculateRate, rates };
