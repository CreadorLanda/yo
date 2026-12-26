import { open } from '@zwosocial/world';
import ilha from './ilha.world.json';

// O mundo está em ilha.world.json e faz-se com as mãos, no Studio, em Mundo. Aqui só se escreve o que é teu.
// The world is in ilha.world.json and is made by hand, in the Studio, in World. Here goes only what is yours.
const world = await open(ilha, { together: true });

// Quem apanha uma moeda diz quantas já tem.
// Whoever takes a coin says how many they have.
world.on('take', 'moeda', (who) => who.say(`${who.get('moedas')}`));

// Dois minutos para chegar à meta, no céu por cima do monte. Quem já lá está bate palmas aos outros.
// Two minutes to get to the finish, in the sky over the hill. Whoever is there claps for the others.
const race = world.rounds({ least: 1, count: 3, lasts: 120, rest: 5 });
race.on('start', () => {
  race.gather();
  world.title({ pt: 'Até lá acima', en: 'All the way up' });
});
world.on('finish', (who) => {
  who.play('cheer');
  race.arrive(who);
});
race.on('end', (places) => world.podium(places));
