export interface RadioProgram {
  id: string;
  name: string;
  host: string;
  timeRange: string;
  genre: string;
}

const SCHEDULE: { startHour: number; endHour: number; program: RadioProgram }[] = [
  {
    startHour: 0,
    endHour: 6,
    program: {
      id: 'madrugada-gold',
      name: 'Madrugada Liquid Gold',
      host: 'Seleção Contínua',
      timeRange: '00:00 – 06:00',
      genre: 'Soft Hits & Baladas Internacionais',
    },
  },
  {
    startHour: 6,
    endHour: 10,
    program: {
      id: 'manha-intercontinental',
      name: 'Manhã Intercontinental',
      host: 'Estúdio Principal',
      timeRange: '06:00 – 10:00',
      genre: 'Clássicos Leves & Alto Astral',
    },
  },
  {
    startHour: 10,
    endHour: 14,
    program: {
      id: 'conexao-global',
      name: 'Conexão Brasil & Mundo',
      host: 'Programação Ao Vivo',
      timeRange: '10:00 – 14:00',
      genre: 'Pop Internacional & MPB Selecionada',
    },
  },
  {
    startHour: 14,
    endHour: 18,
    program: {
      id: 'tarde-hits',
      name: 'Tarde Hits Internacionais',
      host: 'Estúdio Intercontinental',
      timeRange: '14:00 – 18:00',
      genre: 'Flashback, Soul & Adult Contemporary',
    },
  },
  {
    startHour: 18,
    endHour: 21,
    program: {
      id: 'drive-time',
      name: 'Drive Time Classics',
      host: 'Edição Especial',
      timeRange: '18:00 – 21:00',
      genre: 'Grandes Sucessos & Nostalgia',
    },
  },
  {
    startHour: 21,
    endHour: 24,
    program: {
      id: 'noite-gold',
      name: 'Noite Gold Selection',
      host: 'Seleção Noturna',
      timeRange: '21:00 – 00:00',
      genre: 'Lounge, Jazz & Clássicos Românticos',
    },
  },
];

export function getCurrentProgram(date: Date = new Date()): {
  current: RadioProgram;
  next: RadioProgram;
} {
  const hour = date.getHours();
  const idx = SCHEDULE.findIndex((slot) => hour >= slot.startHour && hour < slot.endHour);
  const safeIdx = idx === -1 ? 0 : idx;
  const nextIdx = (safeIdx + 1) % SCHEDULE.length;

  return {
    current: SCHEDULE[safeIdx].program,
    next: SCHEDULE[nextIdx].program,
  };
}
