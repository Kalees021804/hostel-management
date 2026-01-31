"""
Script to make an existing Firebase user an admin
This script adds the admin flag to BOTH custom claims AND the database
"""

import firebase_admin
from firebase_admin import credentials, db, auth

# Firebase credentials
CREDENTIALS_PATH = 'firebase-credentials.json'
DATABASE_URL = 'https://hostel-management-4d2ad-default-rtdb.firebaseio.com'

print("="*60)
print("HOSTEL MANAGEMENT - MAKE USER ADMIN")
print("="*60)

# Initialize Firebase
cred = credentials.Certificate(CREDENTIALS_PATH)
firebase_admin.initialize_app(cred, {
    'databaseURL': DATABASE_URL
})

# Get user email
email = input("\nEnter user email to make admin: ")

try:
    # Get user by email
    user = auth.get_user_by_email(email)
    
    print(f"\n✅ User found: {user.email}")
    print(f"   UID: {user.uid}")
    
    # Set custom claims for admin (for backend use)
    auth.set_custom_user_claims(user.uid, {'admin': True})
    print(f"✅ Custom claims set")
    
    # Set admin flag in database (for frontend use)
    admin_ref = db.reference('admins/' + user.uid)
    admin_ref.set(True)
    print(f"✅ Database admin flag set")
    
    print(f"\n{'='*60}")
    print(f"✅ SUCCESS! {email} is now an admin!")
    print(f"{'='*60}")
    print(f"\nThey can now login using the 'Admin Login' tab.")
    print(f"Admin privileges include:")
    print(f"  - Access to Admin Panel")
    print(f"  - Add electricity/water usage data")
    print(f"  - View all system statistics")
    
except auth.UserNotFoundError:
    print(f"\n❌ ERROR: No user found with email: {email}")
    print("\nOptions:")
    print("1. Register the user first through the web interface")
    print("2. Or create them using the backend.py script (option 8)")
    print("\nTo create admin via backend.py:")
    print("  - Run: python backend.py")
    print("  - Select option 8")
    print("  - Enter email, password, and answer 'y' when asked if admin")
    
except Exception as e:
    print(f"\n❌ ERROR: {str(e)}")
    print("\nPossible issues:")
    print("1. Firebase credentials file not found")
    print("2. Database URL is incorrect")
    print("3. Database rules don't allow write access")
    print("\nTo fix database rules:")
    print("  - Go to Firebase Console → Realtime Database → Rules")
    print("  - Make sure 'admins' path allows write access")

print("\n" + "="*60)