import { createFileRoute } from '@tanstack/react-router';
import {
  ErrorMessage,
  Field,
  FieldArray,
  Form,
  Formik,
  useFormikContext,
} from 'formik';
import * as Yup from 'yup';

export const Route = createFileRoute('/formik')({
  component: FormPageFormik,
});
// ==========================================
// YUP SCHEMA (Tương đương Zod)
// ==========================================
const schema = Yup.object({
  serverName: Yup.string()
    .min(15, 'Tên server phải có ít nhất 15 ký tự')
    .required('Vui lòng nhập tên server'),
  ips: Yup.array()
    .of(
      Yup.object({
        address: Yup.string()
          .matches(
            /^(\d{1,3}\.){3}\d{1,3}$/,
            'Địa chỉ IP không hợp lệ (VD: 192.168.1.1)',
          )
          .required('Vui lòng nhập IP'),
      }),
    )
    .min(1, 'Phải có ít nhất 1 IP'),
  advanced: Yup.object({
    description: Yup.string().optional(),
  }),
});

// Định nghĩa Type dựa trên Schema (Yup cũng hỗ trợ infer type)
type FormValues = Yup.InferType<typeof schema>;

// ==========================================
// COMPONENT: LiveIPPreview
// Dùng useFormikContext để lấy values
// ==========================================
const LiveIPPreview = () => {
  const { values } = useFormikContext<FormValues>();

  // Lưu ý: Với Formik, component này (và cả form) sẽ re-render mỗi khi gõ phím
  console.log('Render: LiveIPPreview');

  return (
    <div style={{ padding: '10px', background: '#f0f4f8', marginTop: '10px' }}>
      <strong>Preview danh sách IP đang nhập:</strong>
      <ul>
        {values.ips?.map((ip, index) => (
          <li key={index}>{ip.address || '(Đang trống)'}</li>
        ))}
      </ul>
    </div>
  );
};

// ==========================================
// COMPONENT: AdvancedSettings
// Formik xử lý context tự động thông qua <Field>
// ==========================================
const AdvancedSettings = () => {
  console.log('Render: AdvancedSettings');

  return (
    <div
      style={{ border: '1px solid #ccc', padding: '10px', marginTop: '20px' }}
    >
      <h4>Cài đặt nâng cao (Child Component)</h4>
      <label>
        Mô tả Server:
        {/* Component <Field> tự động kết nối với Formik Context */}
        <Field
          name='advanced.description'
          placeholder='Nhập mô tả...'
          style={{ marginLeft: '10px' }}
        />
      </label>
    </div>
  );
};

// ==========================================
// COMPONENT CHÍNH
// ==========================================
function FormPageFormik() {
  console.log('Render: Main App (Sẽ chạy mỗi khi gõ phím trong Formik)');

  const initialValues: FormValues = {
    serverName: '',
    ips: [{ address: '' }],
    advanced: { description: '' },
  };

  const onSubmit = (values: FormValues) => {
    alert(JSON.stringify(values, null, 2));
  };

  return (
    <div style={{ padding: '20px', maxWidth: '600px', margin: '0 auto' }}>
      <h2>Cấu hình Server (Formik)</h2>

      <Formik
        initialValues={initialValues}
        validationSchema={schema}
        validateOnBlur={true}
        validateOnChange={true} // Validate real-time
        onSubmit={onSubmit}
      >
        {({ values, errors, touched }) => (
          <Form>
            {/* Tên Server */}
            <div style={{ marginBottom: '20px' }}>
              <label>Tên Server: </label>
              <Field name='serverName' />
              <ErrorMessage
                name='serverName'
                component='p'
                style={{ color: 'red', margin: 0 }}
              />
            </div>

            <hr />

            {/* Render danh sách Dynamic IPs bằng <FieldArray> */}
            <h3>Danh sách IP (Dynamic Fields)</h3>
            <FieldArray name='ips'>
              {({ push, remove }) => (
                <div>
                  {values.ips.map((_, index) => (
                    <div key={index} style={{ marginBottom: '10px' }}>
                      <Field
                        name={`ips.${index}.address`}
                        placeholder='192.168.x.x'
                      />
                      <button
                        type='button'
                        onClick={() => remove(index)}
                        style={{ marginLeft: '10px', color: 'red' }}
                      >
                        Xóa
                      </button>
                      <ErrorMessage
                        name={`ips.${index}.address`}
                        component='p'
                        style={{ color: 'red', margin: 0 }}
                      />
                    </div>
                  ))}
                  <button
                    type='button'
                    onClick={() => push({ address: '' })}
                    style={{ marginBottom: '20px' }}
                  >
                    + Thêm IP
                  </button>
                </div>
              )}
            </FieldArray>

            {/* Preview và Context */}
            <LiveIPPreview />
            <AdvancedSettings />

            <button
              type='submit'
              style={{
                marginTop: '20px',
                padding: '10px 20px',
                background: '#007bff',
                color: '#fff',
                border: 'none',
                cursor: 'pointer',
              }}
            >
              Lưu Cấu Hình
            </button>
          </Form>
        )}
      </Formik>
    </div>
  );
}
