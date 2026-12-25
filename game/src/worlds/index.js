import { Field } from './field.js'; import { Ret } from './ret.js'; import { Mill } from './mill.js'; import { Loom } from './loom.js'; import { City } from './city.js'; import { Ocean } from './ocean.js';
/** Order here is the campaign order. Add a world: write the class, append it here, add its id to core/save.js. */
export const WORLDS = [Field, Ret, Mill, Loom, City, Ocean];
export const byId = (id) => WORLDS.find(w => w.meta.id === id);
