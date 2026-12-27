/**
 * What the camera's effects can land on, in each language of the app.
 *
 * Every word stands next to its label ("Profissão: Dentista"), so none says
 * whether the person is a man or a woman: "Noivado", not "Noivo".
 */

export type Word = readonly [pt: string, en: string];

export const GENDERS: readonly Word[] = [
  ['Feminino', 'Female'],
  ['Masculino', 'Male'],
];

export const JOBS: readonly Word[] = [
  ['Astronauta', 'Astronaut'],
  ['Atleta', 'Athlete'],
  ['Chef de cozinha', 'Chef'],
  ['Cientista', 'Scientist'],
  ['Cineasta', 'Film director'],
  ['Comediante', 'Comedian'],
  ['Dentista', 'Dentist'],
  ['Detetive', 'Detective'],
  ['Docente', 'Teacher'],
  ['DJ', 'DJ'],
  ['Economista', 'Economist'],
  ['Eletricista', 'Electrician'],
  ['Especialista em IA', 'AI specialist'],
  ['Estilista', 'Fashion designer'],
  ['Florista', 'Florist'],
  ['Jornalista', 'Journalist'],
  ['Pesca em alto mar', 'Deep-sea fishing'],
  ['Pianista', 'Pianist'],
  ['Piloto de avião', 'Airline pilot'],
  ['Presidente', 'President'],
  ['Surfista', 'Surfer'],
  ['Taxista', 'Taxi driver'],
  ['Vigilante da natureza', 'Park ranger'],
];

export const LOVES: readonly Word[] = [
  ['Vida a solo', 'Single'],
  ['Em namoro', 'Dating'],
  ['Noivado', 'Engaged'],
  ['Casamento feliz', 'Happily married'],
  ['Três casamentos', 'Married three times'],
  ['É complicado', 'It is complicated'],
  ['Amor à distância', 'Long distance'],
  ['Paixão secreta', 'Secret crush'],
  ['Amor de infância', 'Childhood sweetheart'],
];

export const MONTHS: readonly Word[] = [
  ['Janeiro', 'January'],
  ['Fevereiro', 'February'],
  ['Março', 'March'],
  ['Abril', 'April'],
  ['Maio', 'May'],
  ['Junho', 'June'],
  ['Julho', 'July'],
  ['Agosto', 'August'],
  ['Setembro', 'September'],
  ['Outubro', 'October'],
  ['Novembro', 'November'],
  ['Dezembro', 'December'],
];

export const WINS: readonly Word[] = [
  ['Casa nova', 'A new home'],
  ['Emprego de sonho', 'A dream job'],
  ['Carro novo', 'A new car'],
  ['Diploma', 'A diploma'],
  ['Negócio próprio', 'Your own business'],
  ['Maratona completa', 'A full marathon'],
  ['Um prémio', 'An award'],
  ['Livro publicado', 'A published book'],
  ['Carta de condução', 'A driving licence'],
  ['Um milhão de visualizações', 'A million views'],
];

export const YEAR_LOVES: readonly Word[] = [
  ['Novo amor', 'A new love'],
  ['Reencontro', 'A reunion'],
  ['Pedido de casamento', 'A proposal'],
  ['Paz a solo', 'Peace on your own'],
  ['Amor à distância', 'Long distance'],
  ['Amizade que vira amor', 'From friends to lovers'],
  ['Paixão de verão', 'A summer romance'],
];

export const MONEY: readonly Word[] = [
  ['Muito', 'Plenty'],
  ['Aumento de salário', 'A pay rise'],
  ['Herança inesperada', 'A surprise inheritance'],
  ['Conta a zero', 'A balance of zero'],
  ['Prémio na lotaria', 'A lottery win'],
  ['Poupança recorde', 'Record savings'],
  ['Investimento certeiro', 'A winning investment'],
  ['Só para o almoço', 'Just enough for lunch'],
];

export const YEAR_WORDS: readonly Word[] = [
  ['Aventura', 'Adventure'],
  ['Calma', 'Calm'],
  ['Coragem', 'Courage'],
  ['Crescimento', 'Growth'],
  ['Família', 'Family'],
  ['Festa', 'Party'],
  ['Foco', 'Focus'],
  ['Liberdade', 'Freedom'],
  ['Paz', 'Peace'],
  ['Sorte', 'Luck'],
];

export const POWERS: readonly Word[] = [
  ['Invisibilidade', 'Invisibility'],
  ['Voar', 'Flight'],
  ['Ler mentes', 'Mind reading'],
  ['Parar o tempo', 'Stopping time'],
  ['Superforça', 'Super strength'],
  ['Teletransporte', 'Teleportation'],
  ['Falar com animais', 'Talking to animals'],
  ['Supervelocidade', 'Super speed'],
  ['Controlar o clima', 'Weather control'],
  ['Nunca dormir', 'Never sleeping'],
];

export const WEAKNESSES: readonly Word[] = [
  ['Cócegas', 'Tickles'],
  ['Café frio', 'Cold coffee'],
  ['Segundas-feiras', 'Mondays'],
  ['Bateria a 1%', 'Battery at 1%'],
  ['Baratas', 'Cockroaches'],
  ['Doces', 'Sweets'],
  ['Mensagens por ler', 'Unread messages'],
  ['Acordar cedo', 'Early mornings'],
  ['Falta de internet', 'No internet'],
];

export const ANIMALS: readonly Word[] = [
  ['Palanca-negra-gigante', 'Giant sable antelope'],
  ['Leão', 'Lion'],
  ['Gato', 'Cat'],
  ['Papagaio', 'Parrot'],
  ['Tubarão', 'Shark'],
  ['Elefante', 'Elephant'],
  ['Coruja', 'Owl'],
  ['Camaleão', 'Chameleon'],
  ['Lobo', 'Wolf'],
  ['Golfinho', 'Dolphin'],
  ['Tartaruga', 'Turtle'],
];

export const ELEMENTS: readonly Word[] = [
  ['Fogo', 'Fire'],
  ['Água', 'Water'],
  ['Terra', 'Earth'],
  ['Ar', 'Air'],
  ['Gelo', 'Ice'],
  ['Trovão', 'Thunder'],
  ['Luz', 'Light'],
  ['Sombra', 'Shadow'],
];

export const ERAS: readonly Word[] = [
  ['Reino do Congo', 'Kingdom of Kongo'],
  ['Egito Antigo', 'Ancient Egypt'],
  ['Roma Antiga', 'Ancient Rome'],
  ['Idade Média', 'Middle Ages'],
  ['Pré-história', 'Prehistory'],
  ['Anos 80', 'The 80s'],
  ['Anos 2000', 'The 2000s'],
  ['Ano 3000', 'The year 3000'],
];

export const MISSIONS: readonly Word[] = [
  ['Salvar o planeta', 'Save the planet'],
  ['Encontrar o comando da televisão', 'Find the TV remote'],
  ['Acabar com o trânsito', 'End traffic jams'],
  ['Descobrir um tesouro', 'Find a treasure'],
  ['Fazer voltar a luz', 'Bring the power back'],
  ['Guardar a última bolacha', 'Guard the last biscuit'],
  ['Unir a família', 'Unite the family'],
];

export const SIGNS: readonly Word[] = [
  ['Carneiro', 'Aries'],
  ['Touro', 'Taurus'],
  ['Gémeos', 'Gemini'],
  ['Caranguejo', 'Cancer'],
  ['Leão', 'Leo'],
  ['Virgem', 'Virgo'],
  ['Balança', 'Libra'],
  ['Escorpião', 'Scorpio'],
  ['Sagitário', 'Sagittarius'],
  ['Capricórnio', 'Capricorn'],
  ['Aquário', 'Aquarius'],
  ['Peixes', 'Pisces'],
];

export const MEETINGS: readonly Word[] = [
  ['Na praia', 'At the beach'],
  ['Na fila do pão', 'In the bread queue'],
  ['Num casamento', 'At a wedding'],
  ['No trânsito', 'In traffic'],
  ['Na biblioteca', 'At the library'],
  ['Num jogo online', 'In an online game'],
  ['No aeroporto', 'At the airport'],
  ['Num concerto', 'At a concert'],
  ['No ginásio', 'At the gym'],
  ['Numa mensagem enviada por engano', 'Through a message sent by mistake'],
];
