import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { useForm, useFieldArray, Controller } from 'react-hook-form';

export const Route = createFileRoute('/_forms/DynamicFormDemo')({
  component: DynamicFormDemo,
});
// ── Simulated backend schemas ─────────────────────────────────────
const SCHEMAS = {
  user: {
    name: 'User Config Form',
    fields: [
      {
        name: 'username',
        type: 'text',
        label: 'Username',
        required: true,
        placeholder: 'Enter username',
      },
      {
        name: 'email',
        type: 'email',
        label: 'Email',
        required: true,
        placeholder: 'user@example.com',
      },
      {
        name: 'role',
        type: 'select',
        label: 'Role',
        required: true,
        options: ['admin', 'user', 'viewer'],
      },
      {
        name: 'ips',
        type: 'array',
        label: 'Allowed IPs',
        required: false,
        itemType: 'text',
        itemPlaceholder: '192.168.x.x',
      },
      { name: 'active', type: 'checkbox', label: 'Active', defaultValue: true },
      {
        name: 'notes',
        type: 'textarea',
        label: 'Notes',
        required: false,
        placeholder: 'Optional notes...',
      },
    ],
  },
  server: {
    name: 'Server Config Form',
    fields: [
      {
        name: 'hostname',
        type: 'text',
        label: 'Hostname',
        required: true,
        placeholder: 'server-01.internal',
      },
      {
        name: 'environment',
        type: 'select',
        label: 'Environment',
        required: true,
        options: ['production', 'staging', 'dev'],
      },
      {
        name: 'ports',
        type: 'array',
        label: 'Open Ports',
        required: true,
        itemType: 'text',
        itemPlaceholder: 'e.g. 8080',
      },
      {
        name: 'ssl',
        type: 'checkbox',
        label: 'Enable SSL',
        defaultValue: false,
      },
      {
        name: 'maxConn',
        type: 'text',
        label: 'Max Connections',
        required: false,
        placeholder: '1000',
      },
    ],
  },
};

// ── Dynamic Field renderer ────────────────────────────────────────
function DynamicField({ field, register, control, errors }) {
  const {
    fields: arrFields,
    append,
    remove,
  } = useFieldArray({
    control,
    name: field.name,
    shouldUnregister: true,
  });

  const err = errors?.[field.name];

  switch (field.type) {
    case 'text':
    case 'email':
      return (
        <div className='form-group'>
          <label>
            {field.label}
            {field.required && <span style={{ color: '#EF4444' }}> *</span>}
          </label>
          <input
            type='text'
            placeholder={field.placeholder}
            className={err ? 'error-field' : ''}
            {...register(field.name, {
              required: field.required ? `${field.label} là bắt buộc` : false,
            })}
          />
          {err && <div className='error-msg'>{err.message}</div>}
        </div>
      );

    case 'select':
      return (
        <div className='form-group'>
          <label>
            {field.label}
            {field.required && <span style={{ color: '#EF4444' }}> *</span>}
          </label>
          <select
            className={err ? 'error-field' : ''}
            {...register(field.name, {
              required: field.required ? `Vui lòng chọn ${field.label}` : false,
            })}
          >
            <option value=''>-- Select --</option>
            {field.options.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
          {err && <div className='error-msg'>{err.message}</div>}
        </div>
      );

    case 'array':
      return (
        <div className='form-group'>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 8,
            }}
          >
            <label style={{ marginBottom: 0 }}>
              {field.label}
              {field.required && <span style={{ color: '#EF4444' }}> *</span>}
            </label>
            <button
              type='button'
              className='btn btn-primary btn-sm'
              onClick={() => append('')}
            >
              + Add
            </button>
          </div>
          {arrFields.length === 0 && (
            <div
              style={{
                fontSize: 12,
                color: 'var(--muted)',
                fontStyle: 'italic',
              }}
            >
              No items — click "+ Add" to add one
            </div>
          )}
          {arrFields.map((f, i) => (
            <div key={f.id} className='field-row'>
              <span className='idx'>{i + 1}.</span>
              <input
                type='text'
                placeholder={field.itemPlaceholder}
                {...register(`${field.name}.${i}`, {
                  required: field.required ? 'Không được để trống' : false,
                })}
                style={{ flex: 1 }}
              />
              <button
                type='button'
                className='btn btn-red btn-sm'
                onClick={() => remove(i)}
              >
                ✕
              </button>
            </div>
          ))}
          {err && !Array.isArray(err) && (
            <div className='error-msg'>{err.message}</div>
          )}
        </div>
      );

    case 'checkbox':
      return (
        <div className='form-group'>
          <div className='checkbox-row'>
            <input
              type='checkbox'
              id={field.name}
              defaultChecked={field.defaultValue}
              {...register(field.name)}
            />
            <label className='checkbox-label' htmlFor={field.name}>
              {field.label}
            </label>
          </div>
        </div>
      );

    case 'textarea':
      return (
        <div className='form-group'>
          <label>{field.label}</label>
          <textarea
            placeholder={field.placeholder}
            rows={3}
            style={{
              width: '100%',
              background: 'var(--code-bg)',
              border: '1px solid var(--border)',
              borderRadius: 7,
              padding: '9px 13px',
              color: 'var(--white)',
              fontFamily: 'inherit',
              fontSize: 14,
              resize: 'vertical',
              outline: 'none',
            }}
            {...register(field.name)}
          />
        </div>
      );

    default:
      return null;
  }
}

// ── Main Dynamic Form ─────────────────────────────────────────────
function DynamicFormDemo() {
  const [activeSchema, setActiveSchema] = useState('user');
  const [submitted, setSubmitted] = useState(null);
  const schema = SCHEMAS[activeSchema];

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm();

  const handleSchemaChange = (key) => {
    setActiveSchema(key);
    setSubmitted(null);
    reset();
  };

  return (
    <div>
      <div className='section-header'>
        <div
          className='section-tag'
          style={{ background: '#0A1F12', color: '#10B981' }}
        >
          Demo 04
        </div>
        <h2>Dynamic Form từ Backend Schema</h2>
      </div>

      {/* Schema selector */}
      <div
        className='card'
        style={{ borderColor: '#10B981', marginBottom: 16 }}
      >
        <div className='card-title' style={{ color: '#10B981' }}>
          🌐 Chọn schema từ "backend"
        </div>
        <div style={{ display: 'flex', gap: 10, marginBottom: 14 }}>
          {Object.entries(SCHEMAS).map(([key, s]) => (
            <button
              key={key}
              className={`btn ${activeSchema === key ? 'btn-green' : 'btn-ghost'}`}
              onClick={() => handleSchemaChange(key)}
            >
              {s.name}
            </button>
          ))}
        </div>
        <div style={{ fontSize: 12, color: 'var(--muted)' }}>
          Form tự động render lại khi schema thay đổi — không cần viết hardcode
          field nào.
        </div>
      </div>

      <div className='two-col'>
        {/* Left: rendered form */}
        <div>
          <div className='card' style={{ borderColor: '#3B82F6' }}>
            <div className='card-title' style={{ color: '#3B82F6' }}>
              🎛️ {schema.name}
              <span
                style={{
                  fontSize: 11,
                  color: 'var(--muted)',
                  fontWeight: 400,
                  marginLeft: 8,
                }}
              >
                ({schema.fields.length} fields)
              </span>
            </div>
            <form onSubmit={handleSubmit((data) => setSubmitted(data))}>
              {schema.fields.map((field) => (
                <DynamicField
                  key={`${activeSchema}-${field.name}`}
                  field={field}
                  register={register}
                  control={control}
                  errors={errors}
                />
              ))}
              <button
                type='submit'
                className='btn btn-green'
                style={{ width: '100%', marginTop: 6 }}
              >
                ✓ Submit
              </button>
            </form>
          </div>
        </div>

        {/* Right: schema JSON + code */}
        <div>
          <div
            className='card'
            style={{ borderColor: '#F97316', marginBottom: 14 }}
          >
            <div className='card-title' style={{ color: '#F97316' }}>
              📡 JSON Schema (từ API)
            </div>
            <div className='schema-view'>
              <pre style={{ fontSize: 11 }}>
                {JSON.stringify(schema, null, 2)}
              </pre>
            </div>
          </div>

          <div className='card' style={{ borderColor: '#8B5CF6' }}>
            <div className='card-title' style={{ color: '#8B5CF6' }}>
              ⚙️ DynamicField renderer
            </div>
            <pre
              className='code'
              style={{ fontSize: 10.5 }}
            >{`function DynamicField({ field, register, control }) {
  switch (field.type) {
    case 'text':
      return <input {...register(field.name,
        { required: field.required })} />;
    case 'select':
      return (
        <select {...register(field.name)}>
          {field.options.map(o => <option>{o}</option>)}
        </select>
      );
    case 'array':
      const { fields, append, remove }
        = useFieldArray({ control, name: field.name });
      return fields.map((f, i) => (
        <input key={f.id}
          {...register(\`\${field.name}.\${i}\`)} />
      ));
    case 'checkbox':
      return <input type="checkbox"
        {...register(field.name)} />;
  }
}`}</pre>
          </div>
        </div>
      </div>

      {/* Submitted data */}
      {submitted && (
        <div className='result-box success' style={{ marginTop: 16 }}>
          <strong>✅ Submitted data:</strong>
          <pre className='result-json'>
            {JSON.stringify(submitted, null, 2)}
          </pre>
          <button
            className='btn btn-ghost btn-sm'
            style={{ marginTop: 10 }}
            onClick={() => setSubmitted(null)}
          >
            Clear
          </button>
        </div>
      )}
    </div>
  );
}
