class Pqrs {
  #type;
  #description;

  constructor({ tipo, descripcion }) {
    const types = ['Petición', 'Queja', 'Reclamo', 'Sugerencia'];
    if (!types.includes(tipo)) {
      throw Object.assign(new Error('El campo tipo debe ser Petición, Queja, Reclamo o Sugerencia'), { status: 400 });
    }
    if (typeof descripcion !== 'string' || !descripcion.trim() || descripcion.trim().length > 2000) {
      throw Object.assign(new Error('El campo descripcion es obligatorio y admite máximo 2000 caracteres'), { status: 400 });
    }
    this.#type = tipo;
    this.#description = descripcion.trim();
  }

  get tipo() { return this.#type; }
  get descripcion() { return this.#description; }
  toJSON() { return { tipo: this.#type, descripcion: this.#description }; }
}

module.exports = Pqrs;
