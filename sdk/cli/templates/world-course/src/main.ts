import { open } from '@zwosocial/world';
import percurso from './percurso.world.json';

// O mundo e as regras estão em percurso.world.json, e fazem-se com as mãos, no Studio, em Mundo. Aqui só se escreve o que é teu.
// The world and its rules are in percurso.world.json, and are made by hand, in the Studio, in World. Here goes only what is yours.
await open(percurso, { together: true });
