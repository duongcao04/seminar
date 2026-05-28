import { zodResolver } from '@hookform/resolvers/zod';
import { createFileRoute } from '@tanstack/react-router';
import {
  FormProvider,
  useFieldArray,
  useForm,
  useFormContext,
  useWatch,
  type Control,
} from 'react-hook-form';
import * as z from 'zod';

export const Route = createFileRoute('/form')({
  component: FormPage,
});

const schema = z.object({
  serverName: z.string().min(15, 'Tên server phải có ít nhất 3 ký tự'),
  ips: z
    .array(
      z.object({
        address: z
          .string()
          .regex(
            /^(\d{1,3}\.){3}\d{1,3}$/,
            'Đia chỉ IP không hợp lệ (VD: 192.168.1.1)',
          ),
      }),
    )
    .min(1, 'Phải có ít nhất 1 IP'),
  advanced: z.object({
    description: z.string().optional(),
  }),
});

// Tạo type tự động từ Zod schema
type FormValues = z.infer<typeof schema>;

// ==========================================
// COMPONENT: useWatch()
// Tác dụng: Lắng nghe thay đổi mà không làm re-render toàn bộ form
// ==========================================
const LiveIPPreview = ({ control }: { control: Control<FormValues> }) => {
  // Lắng nghe mảng 'ips'
  const ips = useWatch({
    control,
    name: 'ips',
  });

  console.log('Render: LiveIPPreview'); // Bạn sẽ thấy chỉ component này re-render khi gõ IP

  return (
    <div style={{ padding: '10px', background: '#f0f4f8', marginTop: '10px' }}>
      <strong>Preview danh sách IP đang nhập:</strong>
      <ul>
        {ips?.map((ip, index) => (
          <li key={index}>{ip.address || '(Đang trống)'}</li>
        ))}
      </ul>
    </div>
  );
};

// ==========================================
// COMPONENT: useFormContext()
// Tác dụng: Tránh prop drilling ở các component con nằm sâu bên trong
// ==========================================
const AdvancedSettings = () => {
  // Lấy methods từ FormProvider bọc bên ngoài
  const { register } = useFormContext<FormValues>();

  console.log('Render: AdvancedSettings');

  return (
    <div
      style={{ border: '1px solid #ccc', padding: '10px', marginTop: '20px' }}
    >
      <h4>Cài đặt nâng cao (Child Component)</h4>
      <label>
        Mô tả Server:
        <input
          {...register('advanced.description')}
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
function FormPage() {
  console.log('Render: Main App');

  const methods = useForm<FormValues>({
    mode: 'onChange', // Gõ bất kỳ phím nào
    // mode: 'onTouched', // Bấm ra ngoài (lần 1) ➔ Gõ phím (các lần sau)
    // mode: 'onBlur', // Bấm ra ngoài ô input
    // mode: 'onSubmit', // Bấm nút Submit
    // mode: 'all', // Bất cứ lúc nào (Gõ phím & Bấm ra ngoài)
    resolver: zodResolver(schema),
    defaultValues: {
      serverName: '',
      ips: [{ address: '' }],
      advanced: { description: '' },
    },
  });

  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = methods;

  // 2. useFieldArray() - Xử lý mảng động (thêm/xóa IP)
  const { fields, append, remove } = useFieldArray({
    control,
    name: 'ips',
  });

  const onSubmit = (data: FormValues) => {
    alert(JSON.stringify(data, null, 2));
  };

  return (
    <div style={{ padding: '20px', maxWidth: '600px', margin: '0 auto' }}>
      <h2>Cấu hình Server</h2>

      {/* 4. FormProvider - Bọc toàn bộ form để truyền context xuống component con */}
      <FormProvider {...methods}>
        <form onSubmit={handleSubmit(onSubmit)}>
          {/* Tên Server */}
          <div style={{ marginBottom: '20px' }}>
            <label>Tên Server: </label>
            <input {...register('serverName')} />
            {errors.serverName && (
              <p style={{ color: 'red', margin: 0 }}>
                {errors.serverName.message}
              </p>
            )}
          </div>

          <hr />

          {/* Render danh sách Dynamic IPs bằng useFieldArray */}
          <h3>Danh sách IP (Dynamic Fields)</h3>
          {fields.map((field, index) => (
            <div key={field.id} style={{ marginBottom: '10px' }}>
              <input
                {...register(`ips.${index}.address` as const)}
                placeholder='192.168.x.x'
              />
              <button
                type='button'
                onClick={() => remove(index)}
                style={{ marginLeft: '10px', color: 'red' }}
              >
                Xóa
              </button>
              {errors.ips?.[index]?.address && (
                <p style={{ color: 'red', margin: 0 }}>
                  {errors.ips[index]?.address?.message}
                </p>
              )}
            </div>
          ))}

          <button
            type='button'
            onClick={() => append({ address: '' })}
            style={{ marginBottom: '20px' }}
          >
            + Thêm IP
          </button>

          {/* 3. Lắng nghe thay đổi IP bằng useWatch */}
          <LiveIPPreview control={control} />

          {/* Component con sử dụng useFormContext */}
          <AdvancedSettings />

          <button
            type='submit'
            style={{
              marginTop: '20px',
              padding: '10px 20px',
              background: '#007bff',
              color: '#fff',
            }}
          >
            Lưu Cấu Hình
          </button>
        </form>
      </FormProvider>
    </div>
  );
}
