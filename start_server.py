#!/usr/bin/env python3
"""
Startup script for the AI Debug Assistant
This script starts the Flask API server
"""

import subprocess
import sys
import os

def main():
    print("🤖 AI Debug Assistant - Starting API Server")
    print("=" * 50)
    
    # Check if OPENAI_API_KEY is set
    if not os.getenv("OPENAI_API_KEY"):
        print("⚠️  WARNING: OPENAI_API_KEY environment variable is not set!")
        print("   Please set it before running the server:")
        print("   export OPENAI_API_KEY='your-api-key-here'")
        print("   You can get an API key from: https://platform.openai.com/api-keys")
        print()
    
    print("🚀 Starting Flask API server on http://localhost:5000")
    print("📋 Next steps:")
    print("1. Load the browser extension:")
    print("   - Open Chrome/Edge and go to chrome://extensions/")
    print("   - Enable 'Developer mode'")
    print("   - Click 'Load unpacked' and select this folder")
    print()
    print("2. Test the extension:")
    print("   - Open demo.html in your browser")
    print("   - Select code and click the 'C' button")
    print()
    print("🛑 Press Ctrl+C to stop the server")
    print("=" * 50)
    
    try:
        subprocess.run([sys.executable, "api_server.py"], check=True)
    except KeyboardInterrupt:
        print("\n🛑 Server stopped")
    except Exception as e:
        print(f"❌ Error starting server: {e}")

if __name__ == "__main__":
    main()
