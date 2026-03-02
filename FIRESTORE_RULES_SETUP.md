# Firestore Security Rules Setup

## How to Apply Security Rules

1. **Go to Firebase Console**
   - Visit: https://console.firebase.google.com
   - Select your project: `wingfoil-51035`

2. **Navigate to Firestore Database**
   - Click on "Firestore Database" in the left sidebar
   - Click on the "Rules" tab

3. **Copy the Rules**
   - Open the `firestore.rules` file in this project
   - Copy all the content

4. **Paste and Publish**
   - Paste the content into the Firebase Console rules editor
   - Click "Publish" to save the rules

## What These Rules Do

✅ **Authentication Required**: Only authenticated users can access data
✅ **User Isolation**: Users can only see and modify their own sessions and points
✅ **Ownership Protection**: Users cannot change the `userId` field on updates
✅ **Secure by Default**: All other collections are denied access

## Security Features

### Sessions Collection
- **Read**: Only owner can read
- **Create**: Must be authenticated and set correct userId
- **Update**: Only owner can update, cannot change userId
- **Delete**: Only owner can delete

### SessionPoints Collection
- **Read**: Only owner can read
- **Create**: Must be authenticated and set correct userId
- **Update**: Only owner can update, cannot change userId
- **Delete**: Only owner can delete

## Testing the Rules

After applying the rules:

1. **Sign up for an account** in your app
2. **Create some sessions** - they will be tied to your user ID
3. **Try accessing data** - you should only see your own sessions
4. **Sign in with different account** - you won't see the first user's data

## Important Notes

⚠️ **Existing Data**: If you have existing data in Firestore without `userId` fields, you'll need to migrate it:
   - Add `userId` field to all existing documents
   - Or delete and recreate the data with the new structure

⚠️ **Indexes**: You may need to create composite indexes for queries. Firebase will provide a link in the console if needed.

## Composite Index Required

For the `getAllSessions()` query, you'll need a composite index on:
- Collection: `sessions`
- Fields: `userId` (Ascending), `date` (Descending)

The Firebase console will show a link to create this automatically when you first run the query.
