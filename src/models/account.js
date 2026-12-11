class Account {
  #id;
  #email;
  #name;

  constructor({ id, email, display_name: name }) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email || '')) {
      throw new Error('El correo recibido de Google no es válido');
    }
    this.#id = Number(id);
    this.#email = email.toLowerCase();
    this.#name = String(name || '').trim().slice(0, 120);
  }

  get id() { return this.#id; }
  get email() { return this.#email; }
  get name() { return this.#name; }

  toJSON() {
    return { id: this.#id, email: this.#email, nombre: this.#name };
  }
}

module.exports = Account;
