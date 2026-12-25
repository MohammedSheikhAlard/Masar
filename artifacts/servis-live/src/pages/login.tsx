import Logo from '@/components/Logo';
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  getGetSessionQueryKey,
  getListVehiclesQueryKey,
  useListVehicles,
  useLogin,
  type UserRole,
} from '@workspace/api-client-react';
import { AdminIcon, ChevronIcon, DriverIcon, InfoIcon, PassengerIcon } from '@/components/icons';

const roles = [
  {
    value: 'passenger',
    title: 'راكب',
    description: 'شوف السرافيس القادمة واحجز مقعد',
    Icon: PassengerIcon,
    tile: 'bg-role-passenger-bg text-primary',
  },
  {
    value: 'driver',
    title: 'سائق',
    description: 'اختر مركبتك وأدر الصعود والمقاعد',
    Icon: DriverIcon,
    tile: 'bg-role-driver-bg text-text',
  },
  {
    value: 'admin',
    title: 'إدارة',
    description: 'مديرية النقل: مراقبة الخطوط والتحكم بالمحاكاة',
    Icon: AdminIcon,
    tile: 'bg-role-admin-bg text-role-admin',
  },
] as const;

export default function Login({ notice }: { notice: string | null }) {
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [pickingVehicle, setPickingVehicle] = useState(false);
  const [missingName, setMissingName] = useState(false);
  const params = { name: name.trim() };
  const vehicles = useListVehicles(params, {
    query: { queryKey: getListVehiclesQueryKey(params), enabled: pickingVehicle, refetchInterval: 3000 },
  });
  const login = useLogin({
    mutation: {
      onSuccess: (session) => queryClient.setQueryData(getGetSessionQueryKey(), session),
      onError: () => queryClient.invalidateQueries({ queryKey: getListVehiclesQueryKey() }),
    },
  });

  function enter(role: UserRole, vehicleId?: number) {
    if (login.isPending) return;
    if (!name.trim()) {
      setMissingName(true);
      return;
    }
    login.mutate({ data: { name, role, vehicleId } });
  }

  const error = missingName
    ? 'اكتب اسمك واختر دورك'
    : login.error
      ? ((login.error.data as { error?: string } | null)?.error ?? 'تعذّر الدخول، حاول مرة أخرى')
      : pickingVehicle && vehicles.isError
        ? 'تعذّر تحميل المركبات'
        : null;

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col gap-7 px-6 pb-8 pt-14">
      <div className="flex flex-col items-start gap-3.5">
        <Logo className="size-24 self-center" />
        <h1 className="text-[32px] font-bold leading-[1.2]">مسار</h1>
        <p className="text-[16px] leading-[1.6] text-text-2">
          اعرف سرفيسك قبل ما يوصل، واحجز مقعدك من الموقف.
        </p>
      </div>

      {notice && (
        <p role="status" className="rounded-[10px] bg-badge-warning-bg px-3 py-2.5 text-body-sm text-badge-warning-text">
          {notice}
        </p>
      )}

      <div className="flex flex-col gap-2">
        <label htmlFor="name" className="text-[14px] font-semibold">
          اسمك
        </label>
        <input
          id="name"
          type="text"
          placeholder="مثلاً: سامر"
          value={name}
          maxLength={100}
          onChange={(e) => {
            setName(e.target.value);
            setMissingName(false);
            login.reset();
          }}
          className="h-[52px] rounded-xl border border-border-strong bg-surface px-4 text-[16px]"
        />
      </div>

      <div className="flex flex-col gap-3">
        <p className="text-[14px] font-semibold">ادخل بصفتك</p>
        {error && (
          <p role="alert" className="text-body-sm text-error">
            {error}
          </p>
        )}
        {roles.map(({ value, title, description, Icon, tile }) => (
          <div key={value} className="flex flex-col gap-3">
            <button
              type="button"
              disabled={login.isPending}
              aria-expanded={value === 'driver' ? pickingVehicle : undefined}
              onClick={() => (value === 'driver' ? setPickingVehicle((open) => !open) : enter(value))}
              className="flex items-center gap-3.5 rounded-2xl border border-border bg-surface p-4 text-right"
            >
              <span className={`flex size-12 shrink-0 items-center justify-center rounded-xl ${tile}`}>
                <Icon size={26} stroke={1.8} />
              </span>
              <span className="flex grow flex-col gap-0.5">
                <span className="text-[17px] font-bold">{title}</span>
                <span className="text-body-sm text-text-muted">{description}</span>
              </span>
              <ChevronIcon size={20} className="text-text-muted" />
            </button>
            {value === 'driver' &&
              pickingVehicle &&
              vehicles.data?.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  disabled={v.taken || login.isPending}
                  onClick={() => enter('driver', v.id)}
                  className="flex min-h-[52px] items-center gap-3 rounded-xl border border-border bg-surface px-3.5 text-right disabled:bg-border disabled:text-text-muted"
                >
                  <span className="grow text-body font-semibold">{v.code}</span>
                  <span className="text-[12px] text-text-muted">
                    {v.taken ? 'مع سائق آخر' : v.lineName}
                  </span>
                </button>
              ))}
          </div>
        ))}
      </div>

      <div className="mt-auto flex items-start gap-2.5 rounded-xl border border-border bg-surface px-3.5 py-3">
        <InfoIcon size={18} className="mt-0.5 shrink-0 text-text-muted" />
        <p className="text-[12px] leading-[1.6] text-text-2">
          نسخة محاكاة: الخريطة حقيقية، والمركبات والحجوزات الافتراضية تتحرك تلقائياً. دخول تجريبي بدون كلمة مرور.
        </p>
      </div>
    </main>
  );
}
