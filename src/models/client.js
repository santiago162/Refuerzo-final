class Client {
  #name;
  #email;
  #address;
  #city;

  constructor({ nombre, correo, direccion, ciudad }) {
    this.nombre = nombre;
    this.correo = correo;
    this.direccion = direccion;
    this.ciudad = ciudad;
  }

  get nombre() { return this.#name; }
  set nombre(value) {
    this.#name = Client.text(value, 'nombre', 120);
  }
  get correo() { return this.#email; }
  set correo(value) {
    if (typeof value !== 'string' || value.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      throw Object.assign(new Error('El campo correo debe ser válido'), { status: 400 });
    }
    this.#email = value.trim().toLowerCase();
  }
  get direccion() { return this.#address; }
  set direccion(value) { this.#address = Client.text(value, 'direccion', 200); }
  get ciudad() { return this.#city; }
  set ciudad(value) { this.#city = Client.text(value, 'ciudad', 100); }

  static text(value, field, max) {
    if (typeof value !== 'string' || !value.trim() || value.trim().length > max) {
      throw Object.assign(new Error(`El campo ${field} es obligatorio y admite máximo ${max} caracteres`), { status: 400 });
    }
    return value.trim();
  }

  toJSON() {
    return { nombre: this.#name, correo: this.#email, direccion: this.#address, ciudad: this.#city };
  }
}

module.exports = Client;
