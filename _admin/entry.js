import {mountStaticAdmin} from '../_includes/dust-wave-platform/packages/admin-shell/src/passwordless-entry.js';

export const dashboard=await mountStaticAdmin({origin:ADMIN_API,action:'book_admin'});
