import { useState } from 'react';

export default function ResourceManager({
  title, rows, fields, onSave, onDelete, onRespond, columns, renderCell, emptyText = 'Sin registros'
}) {
  const [editing, setEditing] = useState(null);
  const [draft, setDraft] = useState({});
  const start = (row = {}) => {
    setEditing(row.id || 'new');
    const next = {};
    fields.forEach((field) => { next[field.name] = row[field.name] ?? field.defaultValue ?? ''; });
    setDraft(next);
  };
  const submit = async (event) => {
    event.preventDefault();
    await onSave({ ...(editing !== 'new' ? { id: editing } : {}), ...draft });
    setEditing(null);
  };

  return (
    <section className="panel">
      <div className="panel-heading">
        <div><p className="eyebrow">GESTIÓN</p><h2>{title}</h2></div>
        <button className="button primary" onClick={() => start()}>Crear</button>
      </div>
      {editing !== null && (
        <form className="resource-form" onSubmit={submit}>
          {fields.map((field) => (
            <label key={field.name}>
              {field.label}
              {field.options ? (
                <select required={field.required !== false} value={draft[field.name]}
                  onChange={(event) => setDraft({ ...draft, [field.name]: event.target.value })}>
                  <option value="">Selecciona…</option>
                  {field.options.map((option, index) => <option key={option} value={option}>{field.optionLabels?.[index] || option}</option>)}
                </select>
              ) : (
                <input required={field.required !== false} type={field.type || 'text'}
                  step={field.step} min={field.min} maxLength={field.maxLength}
                  value={draft[field.name]} placeholder={field.placeholder || ''}
                  onChange={(event) => setDraft({ ...draft, [field.name]: event.target.value })} />
              )}
            </label>
          ))}
          <div className="form-actions">
            <button className="button primary" type="submit">Guardar</button>
            <button className="button subtle" type="button" onClick={() => setEditing(null)}>Cancelar</button>
          </div>
        </form>
      )}
      {!rows.length ? <p className="empty">{emptyText}</p> : (
        <div className="table-scroll">
          <table>
            <thead><tr>{columns.map((column) => <th key={column}>{column}</th>)}<th>Acciones</th></tr></thead>
            <tbody>{rows.map((row) => (
              <tr key={row.id}>
                {columns.map((column) => <td key={column}>{renderCell(row, column)}</td>)}
                <td className="row-actions">
                  <button className="text-button" onClick={() => start(row)}>Editar</button>
                  {onRespond && row.estado === 'abierta' && <button className="text-button" onClick={() => onRespond(row)}>Responder</button>}
                  {onDelete && <button className="text-button danger-text" onClick={() => onDelete(row)}>Eliminar</button>}
                </td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </section>
  );
}
