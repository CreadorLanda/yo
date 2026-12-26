import { open } from '@zwosocial/world';
import gorge from '../worlds/gorge.world.json';

const world = await open(gorge, { together: true, hands: true });
void world;
