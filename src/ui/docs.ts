// SPDX-License-Identifier: GPL-3.0-or-later
// The page's stored documents.

import { browserStorage, openDocuments } from "../storage";

export const docs = openDocuments(browserStorage());
