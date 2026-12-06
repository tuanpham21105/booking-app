import DatePicker, { registerLocale } from 'react-datepicker';
import { vi } from 'date-fns/locale/vi';
import { Calendar } from 'lucide-react';
import 'react-datepicker/dist/react-datepicker.css';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

registerLocale('vi', vi);

interface DateInputProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  'aria-label'?: string;
}

function parseIsoDate(iso: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }
  return date;
}

function formatIsoDate(date: Date | null): string {
  if (!date || Number.isNaN(date.getTime())) return '';
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function DateInput({
  id,
  value,
  onChange,
  placeholder = 'dd/mm/yyyy',
  disabled = false,
  className,
  'aria-label': ariaLabel,
}: DateInputProps) {
  const selectedDate = parseIsoDate(value);

  return (
    <div className={cn('relative flex items-center', className)}>
      <DatePicker
        id={id}
        selected={selectedDate}
        onChange={(date: Date | null) => onChange(formatIsoDate(date))}
        dateFormat="dd/MM/yyyy"
        locale="vi"
        placeholderText={placeholder}
        disabled={disabled}
        wrapperClassName="w-full"
        popperClassName="!z-[60]"
        customInput={<Input aria-label={ariaLabel} className="pr-8" />}
      />
      <Calendar className="pointer-events-none absolute right-2.5 h-4 w-4 text-muted-foreground" />
    </div>
  );
}
