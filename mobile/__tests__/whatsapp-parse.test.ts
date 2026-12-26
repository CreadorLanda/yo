import { describe, expect, test } from 'bun:test';

import { kindOfFile, looksExported, mimeOfFile, parseExport, titleFromFile } from '@/data/whatsapp/parse';

const day = (y: number, m: number, d: number, h = 0, mi = 0, s = 0) => new Date(y, m - 1, d, h, mi, s).getTime();
const L = '\u200e';

describe('android', () => {
  const text = [
    `12/01/24, 21:45 - As mensagens e as chamadas são encriptadas de ponta a ponta. Toque para saber mais.`,
    `12/01/24, 21:45 - Ana Luísa: Boa noite`,
    `como está?`,
    ``,
    `Tudo bem por aqui`,
    `12/01/24, 21:46 - Rui: ${L}IMG-20240112-WA0003.jpg (ficheiro anexado)`,
    `Na praia: que dia`,
    `12/01/24, 21:47 - Rui: <Ficheiro não revelado>`,
    `13/01/24, 08:00 - Ana Luísa: Esta mensagem foi apagada`,
    `13/01/24, 08:01 - Ana Luísa: às 10:30: no café <Esta mensagem foi editada>`,
  ].join('\n');

  test('lê as mensagens, com as linhas seguintes e a hora certa', () => {
    const { messages, people, from } = parseExport(text, { files: ['IMG-20240112-WA0003.jpg'] });
    expect(from).toBe('android');
    expect(people).toEqual([
      { name: 'Ana Luísa', count: 3 },
      { name: 'Rui', count: 2 },
    ]);
    expect(messages.map((m) => m.kind)).toEqual(['system', 'text', 'file', 'missing', 'deleted', 'text']);
    expect(messages[1]).toEqual({
      at: day(2024, 1, 12, 21, 45),
      sender: 'Ana Luísa',
      text: 'Boa noite\ncomo está?\n\nTudo bem por aqui',
      kind: 'text',
    });
    expect(messages[2]).toMatchObject({ file: 'IMG-20240112-WA0003.jpg', text: 'Na praia: que dia' });
    expect(messages[3]).toMatchObject({ missing: 'media', text: '' });
    expect(messages[5]).toMatchObject({ text: 'às 10:30: no café', edited: true, at: day(2024, 1, 13, 8, 1) });
  });

  test('o ficheiro que não veio fica como em falta, com o seu tipo', () => {
    const { messages } = parseExport(text);
    expect(messages[2]).toMatchObject({ kind: 'missing', missing: 'image', text: 'Na praia: que dia' });
  });

  test('o ano por extenso, sem vírgula, e o relógio de 12 horas', () => {
    expect(parseExport('31/12/2023 21:45 - Ana: Olá').messages[0].at).toBe(day(2023, 12, 31, 21, 45));
    expect(parseExport('12/31/23, 9:45\u202fPM - Ana: Hi').messages[0].at).toBe(day(2023, 12, 31, 21, 45));
    expect(parseExport('31/12/23, 12:05 a.\u00a0m. - Ana: Hola').messages[0].at).toBe(day(2023, 12, 31, 0, 5));
    expect(parseExport('31.12.23, 21:45 - Ana: Hallo').messages[0].at).toBe(day(2023, 12, 31, 21, 45));
    expect(parseExport('2023-12-31, 21:45 - Ana: Hej').messages[0].at).toBe(day(2023, 12, 31, 21, 45));
  });

  test('os algarismos de outras escritas', () => {
    expect(parseExport('٣١/١٢/٢٣، ٢١:٤٥ - Ana: x').messages.length).toBe(0);
    expect(parseExport('٣١/١٢/٢٣, ٢١:٤٥ - Ana: x').messages[0].at).toBe(day(2023, 12, 31, 21, 45));
  });

  test('um aviso com dois pontos não vira pessoa', () => {
    const { messages, people } = parseExport(
      ['12/01/24, 10:00 - Ana mudou o nome do grupo de "Viagem: Lisboa" para "Porto"', '12/01/24, 10:01 - Rui: Certo'].join('\n'),
    );
    expect(messages[0]).toMatchObject({ kind: 'system', sender: null });
    expect(people).toEqual([{ name: 'Rui', count: 1 }]);
  });

  test('o que está entre parênteses só é anexo quando o é', () => {
    const { messages } = parseExport('12/01/24, 10:00 - Ana: relatorio.pdf (o que pediu ontem)\n12/01/24, 10:01 - Ana: contas.pdf (ficheiro anexado)', {
      files: ['contas.pdf'],
    });
    expect(messages[0]).toMatchObject({ kind: 'text', text: 'relatorio.pdf (o que pediu ontem)' });
    expect(messages[1]).toMatchObject({ kind: 'file', file: 'contas.pdf' });
  });

  test('um aviso de ficheiro em falta numa língua não prevista reconhece-se por se repetir', () => {
    const line = (n: number) => `12/01/24, 10:0${n} - Ana: <Xyz abc>`;
    expect(parseExport([1, 2, 3].map(line).join('\n')).messages.map((m) => m.kind)).toEqual(['missing', 'missing', 'missing']);
    expect(parseExport(line(1)).messages[0]).toMatchObject({ kind: 'text', text: '<Xyz abc>' });
  });
});

describe('iphone', () => {
  const text = [
    `[12/01/24, 21:45:10] Família Landa: ${L}As mensagens e as chamadas são encriptadas de ponta a ponta.`,
    `${L}[12/01/24, 21:45:12] ~ Ana: ${L}<anexado: 00000012-PHOTO-2024-01-12-21-45-12.jpg>`,
    `[12/01/24, 21:45:30] Rui: Veja isto ${L}<anexado: 00000013-AUDIO-2024-01-12-21-45-30.opus>`,
    `[12/01/24, 21:46:00] Rui: ${L}imagem ocultada`,
    `[12/01/24, 21:46:30] Rui: Contas.pdf • ${L}2 páginas ${L}documento omitido`,
    `[12/01/24, 21:47:00] Rui: ${L}Localização: https://maps.google.com/?q=-8.8,13.2`,
    `[12/01/24, 21:48:00] Ana: 12/01/24, 10:00 - Rui: linha copiada`,
    `[12/01/24, 21:49:00] Ana: ${L}Chamada de voz não atendida`,
  ].join('\r\n');

  test('lê anexos, avisos e o que ficou de fora', () => {
    const { messages, people, from } = parseExport(text, {
      files: ['pasta/00000012-PHOTO-2024-01-12-21-45-12.jpg', '00000013-AUDIO-2024-01-12-21-45-30.opus'],
    });
    expect(from).toBe('iphone');
    expect(messages.map((m) => m.kind)).toEqual(['system', 'file', 'file', 'missing', 'missing', 'text', 'text', 'system']);
    // O nome do grupo só aparece nos avisos: não é uma pessoa.
    expect(people.map((p) => p.name).sort()).toEqual(['Ana', 'Rui']);
    expect(messages[1]).toMatchObject({ at: day(2024, 1, 12, 21, 45, 12), sender: 'Ana', text: '' });
    expect(messages[2]).toMatchObject({ text: 'Veja isto', file: '00000013-AUDIO-2024-01-12-21-45-30.opus' });
    expect(messages[3]).toMatchObject({ missing: 'image' });
    expect(messages[4]).toMatchObject({ missing: 'document', text: 'Contas.pdf • 2 páginas' });
    expect(messages[5].text).toContain('https://maps.google.com');
    // Uma linha copiada de outra exportação não começa uma mensagem nova.
    expect(messages[6].text).toBe('12/01/24, 10:00 - Rui: linha copiada');
  });
});

test('as frases de um iPhone em português de Portugal', () => {
  const text = [
    `${L}[23/08/26, 11:05:10] Ana: ${L}<anexo: 00000003-STICKER-2026-08-23-11-05-10.webp>`,
    `${L}[23/08/26, 11:06:10] Ana: ${L}imagem não revelada`,
    `${L}[23/08/26, 11:07:10] Rui: ${L}Chamada de voz. ${L}12 min`,
    `${L}[23/08/26, 11:08:10] Rui: ${L}Chamada de voz perdida. ${L}Toque para devolver a chamada`,
    `[23/08/26, 11:09:10] Rui: `,
    `[23/08/26, 11:10:10] Rui: Já corrigi ${L}<Esta mensagem foi editada>`,
  ].join('\r\n');
  const { messages, people } = parseExport(text, { files: ['00000003-STICKER-2026-08-23-11-05-10.webp'] });
  expect(messages.map((m) => [m.kind, m.text])).toEqual([
    ['file', ''],
    ['missing', ''],
    ['system', 'Chamada de voz · 12 min'],
    ['system', 'Chamada de voz perdida.'],
    ['missing', ''],
    ['text', 'Já corrigi'],
  ]);
  expect(messages[1].missing).toBe('image');
  expect(messages[5].edited).toBe(true);
  // As chamadas são avisos: não contam como mensagens da pessoa.
  expect(people).toEqual([
    { name: 'Ana', count: 2 },
    { name: 'Rui', count: 2 },
  ]);
});

describe('a ordem do dia e do mês', () => {
  test('um dia acima de 12 decide', () => {
    expect(parseExport('1/2/24, 10:00 - A: x\n13/2/24, 10:00 - A: y').messages[0].at).toBe(day(2024, 2, 1, 10));
    expect(parseExport('1/2/24, 10:00 - A: x\n1/13/24, 10:00 - A: y').messages[0].at).toBe(day(2024, 1, 2, 10));
  });

  test('quando os dois servem, vale a que não anda para trás', () => {
    // Dia primeiro andaria de março para janeiro; mês primeiro segue em frente.
    const text = ['3/1/24, 10:00 - A: a', '3/2/24, 10:00 - A: b', '4/1/24, 10:00 - A: c'].join('\n');
    expect(parseExport(text).messages.map((m) => m.at)).toEqual([day(2024, 3, 1, 10), day(2024, 3, 2, 10), day(2024, 4, 1, 10)]);
  });

  test('sem outra pista, vale a do telemóvel', () => {
    expect(parseExport('1/2/24, 10:00 - A: x').messages[0].at).toBe(day(2024, 2, 1, 10));
    expect(parseExport('1/2/24, 10:00 - A: x', { dayFirst: false }).messages[0].at).toBe(day(2024, 1, 2, 10));
  });
});

test('um texto que não é uma exportação não dá mensagens', () => {
  expect(parseExport('Olá\n12 pessoas - 4 mesas\n').messages).toEqual([]);
  expect(parseExport('').messages).toEqual([]);
});

test('o nome da conversa vem do nome do ficheiro', () => {
  expect(titleFromFile('WhatsApp Chat with Ana Luísa.txt')).toBe('Ana Luísa');
  expect(titleFromFile('Conversa do WhatsApp com Família Landa.zip')).toBe('Família Landa');
  expect(titleFromFile('WhatsApp Chat - Ana (2).zip')).toBe('Ana');
  expect(titleFromFile('WhatsApp-Chat mit Ana.txt')).toBe('Ana');
  expect(titleFromFile('Discussion WhatsApp avec Ana.txt')).toBe('Ana');
  expect(titleFromFile('Chat de WhatsApp con Ana con acento.txt')).toBe('Ana con acento');
  expect(titleFromFile('_chat.txt')).toBeNull();
  expect(looksExported('Conversa do WhatsApp com Ana.zip')).toBe(true);
  expect(looksExported('pack.zip')).toBe(false);
});

test('o tipo de cada ficheiro', () => {
  expect(kindOfFile('STK-20240112-WA0001.webp')).toBe('sticker');
  expect(kindOfFile('PTT-20240112-WA0001.opus')).toBe('audio');
  expect(kindOfFile('Contas.xlsx')).toBe('document');
  expect(mimeOfFile('a.JPG')).toBe('image/jpeg');
});

test('quarenta mil mensagens leem-se depressa', () => {
  const lines: string[] = [];
  for (let i = 0; i < 40_000; i++) lines.push(`${(i % 28) + 1}/01/24, 10:00 - ${i % 2 ? 'Ana' : 'Rui'}: mensagem ${i} com algumas palavras`);
  const t0 = performance.now();
  expect(parseExport(lines.join('\n')).messages.length).toBe(40_000);
  expect(performance.now() - t0).toBeLessThan(3000);
});
