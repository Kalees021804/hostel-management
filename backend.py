"""
Hostel Management System - Python Backend
This script provides backend functionality for Firebase data management
"""

import firebase_admin
from firebase_admin import credentials, db, auth
from datetime import datetime, timedelta
import json

class HostelManagementBackend:
    def __init__(self, credentials_path, database_url):
        """
        Initialize Firebase connection
        
        Args:
            credentials_path: Path to Firebase service account JSON file
            database_url: Firebase Realtime Database URL
        """
        cred = credentials.Certificate(credentials_path)
        firebase_admin.initialize_app(cred, {
            'databaseURL': database_url
        })
        self.db = db.reference()
    
    def add_electricity_usage(self, date, usage, cost_per_unit=7.5):
        """
        Add electricity usage data
        
        Args:
            date: Date in YYYY-MM-DD format
            usage: Usage in kWh
            cost_per_unit: Cost per kWh in rupees
        """
        total_cost = usage * cost_per_unit
        
        data = {
            'usage': usage,
            'costPerUnit': cost_per_unit,
            'cost': total_cost,
            'timestamp': datetime.now().timestamp()
        }
        
        self.db.child('electricity').child(date).set(data)
        print(f"✓ Electricity data added for {date}: {usage} kWh, ₹{total_cost}")
        return data
    
    def add_water_usage(self, date, usage, cost_per_liter=0.05):
        """
        Add water usage data
        
        Args:
            date: Date in YYYY-MM-DD format
            usage: Usage in liters
            cost_per_liter: Cost per liter in rupees
        """
        total_cost = usage * cost_per_liter
        
        data = {
            'usage': usage,
            'costPerUnit': cost_per_liter,
            'cost': total_cost,
            'timestamp': datetime.now().timestamp()
        }
        
        self.db.child('water').child(date).set(data)
        print(f"✓ Water data added for {date}: {usage} L, ₹{total_cost}")
        return data
    
    def get_electricity_data(self, start_date=None, end_date=None):
        """
        Retrieve electricity usage data
        
        Args:
            start_date: Start date (optional)
            end_date: End date (optional)
        """
        electricity_ref = self.db.child('electricity')
        data = electricity_ref.get()
        
        if data is None:
            return {}
        
        # Filter by date range if provided
        if start_date and end_date:
            filtered_data = {
                date: values for date, values in data.items()
                if start_date <= date <= end_date
            }
            return filtered_data
        
        return data
    
    def get_water_data(self, start_date=None, end_date=None):
        """
        Retrieve water usage data
        
        Args:
            start_date: Start date (optional)
            end_date: End date (optional)
        """
        water_ref = self.db.child('water')
        data = water_ref.get()
        
        if data is None:
            return {}
        
        # Filter by date range if provided
        if start_date and end_date:
            filtered_data = {
                date: values for date, values in data.items()
                if start_date <= date <= end_date
            }
            return filtered_data
        
        return data
    
    def calculate_monthly_cost(self, year, month):
        """
        Calculate total cost for a specific month
        
        Args:
            year: Year (e.g., 2024)
            month: Month (1-12)
        """
        # Get all electricity data
        electricity_data = self.get_electricity_data()
        water_data = self.get_water_data()
        
        total_electricity_cost = 0
        total_water_cost = 0
        
        # Calculate electricity cost for the month
        for date, values in electricity_data.items():
            date_obj = datetime.strptime(date, '%Y-%m-%d')
            if date_obj.year == year and date_obj.month == month:
                total_electricity_cost += values.get('cost', 0)
        
        # Calculate water cost for the month
        for date, values in water_data.items():
            date_obj = datetime.strptime(date, '%Y-%m-%d')
            if date_obj.year == year and date_obj.month == month:
                total_water_cost += values.get('cost', 0)
        
        total_cost = total_electricity_cost + total_water_cost
        
        print(f"\n{'='*50}")
        print(f"Monthly Cost Report - {month}/{year}")
        print(f"{'='*50}")
        print(f"Electricity Cost: ₹{total_electricity_cost:.2f}")
        print(f"Water Cost:       ₹{total_water_cost:.2f}")
        print(f"{'='*50}")
        print(f"Total Cost:       ₹{total_cost:.2f}")
        print(f"{'='*50}\n")
        
        return {
            'electricity': total_electricity_cost,
            'water': total_water_cost,
            'total': total_cost
        }
    
    def generate_sample_data(self, days=30):
        """
        Generate sample data for testing
        
        Args:
            days: Number of days to generate data for
        """
        print(f"\nGenerating sample data for {days} days...")
        
        import random
        
        for i in range(days):
            date = (datetime.now() - timedelta(days=days-i-1)).strftime('%Y-%m-%d')
            
            # Random electricity usage (30-80 kWh)
            electricity_usage = round(random.uniform(30, 80), 2)
            self.add_electricity_usage(date, electricity_usage)
            
            # Random water usage (500-1500 liters)
            water_usage = round(random.uniform(500, 1500), 2)
            self.add_water_usage(date, water_usage)
        
        print(f"\n✓ Sample data generated successfully!")
    
    def create_user(self, email, password, is_admin=False):
        """
        Create a new user in Firebase Authentication
        
        Args:
            email: User email
            password: User password
            is_admin: Whether user is admin (default: False)
        """
        try:
            user = auth.create_user(
                email=email,
                password=password
            )
            
            # Set custom claims for admin users
            if is_admin:
                auth.set_custom_user_claims(user.uid, {'admin': True})
            
            print(f"✓ User created: {email} (Admin: {is_admin})")
            return user
        except Exception as e:
            print(f"✗ Error creating user: {str(e)}")
            return None
    
    def get_usage_statistics(self):
        """
        Get overall usage statistics
        """
        electricity_data = self.get_electricity_data()
        water_data = self.get_water_data()
        
        # Calculate statistics
        total_electricity = sum(v.get('usage', 0) for v in electricity_data.values())
        total_water = sum(v.get('usage', 0) for v in water_data.values())
        total_electricity_cost = sum(v.get('cost', 0) for v in electricity_data.values())
        total_water_cost = sum(v.get('cost', 0) for v in water_data.values())
        
        print(f"\n{'='*50}")
        print(f"Overall Usage Statistics")
        print(f"{'='*50}")
        print(f"Total Electricity Usage: {total_electricity:.2f} kWh")
        print(f"Total Water Usage:       {total_water:.2f} L")
        print(f"Total Electricity Cost:  ₹{total_electricity_cost:.2f}")
        print(f"Total Water Cost:        ₹{total_water_cost:.2f}")
        print(f"Total Cost:              ₹{(total_electricity_cost + total_water_cost):.2f}")
        print(f"{'='*50}\n")
        
        return {
            'total_electricity': total_electricity,
            'total_water': total_water,
            'total_electricity_cost': total_electricity_cost,
            'total_water_cost': total_water_cost,
            'total_cost': total_electricity_cost + total_water_cost
        }


# Example usage
if __name__ == "__main__":
    # Initialize backend
    # Replace with your Firebase credentials path and database URL
    CREDENTIALS_PATH = 'firebase-credentials.json'
    DATABASE_URL = 'https://hostel-management-4d2ad-default-rtdb.firebaseio.com'
    print("="*60)
    print("HOSTEL MANAGEMENT SYSTEM - BACKEND")
    print("="*60)
    
    try:
        backend = HostelManagementBackend(CREDENTIALS_PATH, DATABASE_URL)
        
        # Menu-driven interface
        while True:
            print("\n" + "="*60)
            print("MAIN MENU")
            print("="*60)
            print("1. Add Electricity Usage")
            print("2. Add Water Usage")
            print("3. View Electricity Data")
            print("4. View Water Data")
            print("5. Calculate Monthly Cost")
            print("6. Generate Sample Data")
            print("7. Get Usage Statistics")
            print("8. Create User Account")
            print("9. Exit")
            print("="*60)
            
            choice = input("\nEnter your choice (1-9): ")
            
            if choice == '1':
                date = input("Enter date (YYYY-MM-DD) or press Enter for today: ")
                if not date:
                    date = datetime.now().strftime('%Y-%m-%d')
                usage = float(input("Enter electricity usage (kWh): "))
                cost_per_unit = float(input("Enter cost per unit (default 7.5): ") or 7.5)
                backend.add_electricity_usage(date, usage, cost_per_unit)
            
            elif choice == '2':
                date = input("Enter date (YYYY-MM-DD) or press Enter for today: ")
                if not date:
                    date = datetime.now().strftime('%Y-%m-%d')
                usage = float(input("Enter water usage (liters): "))
                cost_per_liter = float(input("Enter cost per liter (default 0.05): ") or 0.05)
                backend.add_water_usage(date, usage, cost_per_liter)
            
            elif choice == '3':
                data = backend.get_electricity_data()
                print(json.dumps(data, indent=2))
            
            elif choice == '4':
                data = backend.get_water_data()
                print(json.dumps(data, indent=2))
            
            elif choice == '5':
                year = int(input("Enter year (e.g., 2024): "))
                month = int(input("Enter month (1-12): "))
                backend.calculate_monthly_cost(year, month)
            
            elif choice == '6':
                days = int(input("Enter number of days (default 30): ") or 30)
                backend.generate_sample_data(days)
            
            elif choice == '7':
                backend.get_usage_statistics()
            
            elif choice == '8':
                email = input("Enter email: ")
                password = input("Enter password: ")
                is_admin = input("Is admin? (y/n): ").lower() == 'y'
                backend.create_user(email, password, is_admin)
            
            elif choice == '9':
                print("\nThank you for using Hostel Management System!")
                break
            
            else:
                print("\n✗ Invalid choice! Please try again.")
    
    except Exception as e:
        print(f"\n✗ Error: {str(e)}")
        print("\nPlease make sure:")
        print("1. Firebase credentials file exists")
        print("2. Database URL is correct")
        print("3. Firebase Admin SDK is installed (pip install firebase-admin)")
