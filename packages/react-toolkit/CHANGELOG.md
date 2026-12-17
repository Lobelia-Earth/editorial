# @isardsat/editorial-react-toolkit

## 6.33.2

## 6.33.1

## 6.33.0

## 6.32.1

## 6.32.0

## 6.31.1

## 6.31.0

## 6.30.0

## 6.29.0

## 6.28.2

## 6.28.1

## 6.28.0

### Minor Changes

- 2a41b1f: Edit uploaded images (crop, rotate, resize, format and quality) from the admin, saving the result as a copy. Uploaded file fields accept `aspectRatio` and `maxWidth` to constrain the editor.

## 6.27.1

### Patch Changes

- a326b75: Fix file picker image previews in local development

## 6.27.0

### Minor Changes

- 416c5dc: Delete large files through the large file handler

## 6.26.0

### Minor Changes

- 8452bf9: Add `PreviewMenu`, a framework-agnostic preview mode indicator, and support React 19

## 6.25.0

### Minor Changes

- f571d22: Add `PreviewMenu`, a framework-agnostic preview mode indicator, and support React 19

## 6.24.0

### Minor Changes

- d405f9e: Adds the `blocks` field type: an ordered list of blocks of different types, each with its own fields, stored inline in the item. Editors can add, reorder (drag and drop), collapse and remove blocks. The server resolves uploaded files and references inside blocks, and renames or removes references inside blocks when the referenced item changes.

## 6.23.0

### Minor Changes

- f0c4bda: Adds drag-and-drop reordering of selected items in multiselect inputs, with touch and keyboard support. The new order is saved to the data files.

## 6.22.0

### Minor Changes

- c8b059c: Adds allowFreeInput option to schema, allowing users to enter custom items in select and multiselect inputs.

## 6.21.1

### Patch Changes

- 9a46a5b: Fix create new singleton item

## 6.21.0

### Minor Changes

- 5afd9bc: Adds buttons to restore unpublished and modified fields to its published values

## 6.20.0

### Minor Changes

- 812bf92: M
  - Update delete item UI
  - Fix IDs collision

## 6.19.5

### Patch Changes

- 5e1246c: Ensure URL starts with http or / for image metadata fetching

## 6.19.4

### Patch Changes

- cc2c26a: Ensure URL starts with http or / for image metadata fetching

## 6.19.3

### Patch Changes

- 12d7b41: Ensure URL starts with http or / for image metadata fetching

## 6.19.2

### Patch Changes

- 356dd70: Exclude empty preview values from changed fields comparison

## 6.19.1

### Patch Changes

- 7619fb6: Fix backward string multiple compatibility

## 6.19.0

### Minor Changes

- 257f21e: Show notifiations and loading state on all user actions

## 6.18.2

### Patch Changes

- b3b3572: Fix backward select compatibility

## 6.18.1

### Patch Changes

- 2d743c4: Update content fetching to ensure real-time diff without caching

## 6.18.0

### Minor Changes

- dcbc22f: - Inject Firebase token on each request.
  - Verify Firebase token on the server using Google public keys, requiring no extra configuration on Editorial.
  - Add firebaseAuth middleware to protect routes.

## 6.17.0

### Minor Changes

- 74f9fff: - Adds /api/v1/diff endpoint that compares preview and production data.
  - Adds an unpublished changes table on dashboard showing all pending changes with color-coded status badge.
  - Highlight modified fields in ItemForm with yellow ring and "(modified)" label.
  - Adds delete confirmation dialog to prevent accidental deletions.

## 6.16.0

### Minor Changes

- 5ae66db: Improves init command to ensure all required files are created even if the editorial directory already exists.

## 6.15.0

### Minor Changes

- 7ff5f4d: - Adds a new /api/v1/meta-schema endpoint that returns the JSON Schema for the Editorial configuration.
  - Includes optional `allowedExtraFields` parameter to allow additional fields not defined in the meta-schema.
  - - Updated the CLI `init` command to automatically add the line `# yaml-language-server: $schema=http://localhost:3001/api/v1/meta-schema` to schema.yml

## 6.14.0

### Minor Changes

- 61cb350: This PR adds:
  - select and multiselect (with maxSelectedItems and 'minSelectedItems` optional fields) field types.
  - Support for dynamic options via $field_name references to populate from other data types.
  - resolve param to /api/v1/data /api/v1/data/{itemType} /api/v1/data/{itemType}/{id} GET endpoints which resolve referenced fields to full objects.

## 6.13.2

### Patch Changes

- bf07080: Fix upload types

## 6.13.1

### Patch Changes

- 9d96ec7: Fix file management

## 6.13.0

### Minor Changes

- b9794dd: Improved file picker. Now shows file info and a preview version for images.

## 6.12.2

### Patch Changes

- 53c1b5d: Fix css export

## 6.12.1

### Patch Changes

- 27ffefe: Fix react-toolkit exports

## 6.12.0

### Minor Changes

- 63c528e: Add react-toolkit package to export useful react components
