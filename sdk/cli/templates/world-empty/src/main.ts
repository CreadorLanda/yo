import { open } from '@zwosocial/world';
import mundo from './mundo.world.json';

// O mundo e as regras estão em mundo.world.json, e fazem-se com as mãos, no Studio, em Mundo. Aqui só se escreve o que é teu.
// The world and its rules are in mundo.world.json, and are made by hand, in the Studio, in World. Here goes only what is yours.
await open(mundo, { together: true });
