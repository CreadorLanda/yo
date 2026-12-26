import { open } from '@zwosocial/world';
import ilha from './ilha.world.json';

// O mundo está em ilha.world.json. Faz-se no Studio, em Mundo: aqui escreve-se só o que é teu.
const world = await open(ilha, { together: true });

world.on('take', 'moeda', (who) => who.say('+1'));

// Uma corrida até à meta. Enquanto ela não começa, anda-se à vontade.
const race = world.rounds({ least: 1, count: 3, lasts: 90, rest: 6 });
race.on('start', () => race.gather());
world.on('finish', (who) => race.arrive(who));
race.on('end', (places) => world.podium(places));
