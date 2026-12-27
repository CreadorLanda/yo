import { open } from '@zwosocial/world';
import ilha from './ilha.world.json';

// O mundo e as regras estão em ilha.world.json, e fazem-se com as mãos, no Studio, em Mundo. Aqui só se escreve o que é teu.
// The world and its rules are in ilha.world.json, and are made by hand, in the Studio, in World. Here goes only what is yours.
const world = await open(ilha, { together: true });

// Quem apanha uma moeda diz quantas já tem.
// Whoever takes a coin says how many they have.
world.on('take', 'moeda', (who) => who.say(`${who.get('moedas')}`));

// Há confetes para cada um que chega à meta.
// There is confetti for each one who gets to the finish.
world.on('finish', (who) => world.puff('confetti', who.at));
