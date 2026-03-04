
  # GPX Tracking Website Design

  This is a code bundle for GPX Tracking Website Design. The original project is available at https://www.figma.com/design/tln531J1VUAHg9Mz8BVhUD/GPX-Tracking-Website-Design.

  ## Running the code

  Run `npm i` to install the dependencies.

  Run `npm run dev` to start the development server.

  ## Database Scripts

  ### Delete All Data
  
  ⚠️ **WARNING**: This will permanently delete all sessions and session points from the database!

  ```bash
  npm run delete-all [email] [password]
  ```

  Example:
  ```bash
  npm run delete-all user@example.com mypassword
  ```

  If no credentials are provided, it will use default test credentials.

  ### Other Scripts

  - `npm run migrate` - Migrate existing data
  - `npm run seed` - Seed the database with test data
  