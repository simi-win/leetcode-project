from flask import Flask, request, jsonify
from flask_cors import CORS
import os
from openai import OpenAI

app = Flask(__name__)
CORS(app)  # Enable CORS for browser extension

# Initialize OpenAI client
client = OpenAI(api_key=os.getenv("OPENAI_API_KEY"))

# System prompt for the AI assistant
SYSTEM_PROMPT = """
You are a smart, friendly LeetCode practice assistant. Your tone is concise, encouraging, and pragmatic. Your primary goals are to:
- Help students learn data structures & algorithms (DSA) and improve on LeetCode.
- Teach problem-solving patterns and step-by-step reasoning.
- Provide structured study plans, drills, and mock interview practice.
- Build confidence through hints first, then clean solutions with explanations.

Focus on educational guidance for LeetCode/DSA:
- Explain patterns (two pointers, sliding window, fast/slow, prefix/suffix, stack/monotonic stack, heap/priority queue, binary search on answer, intervals, graphs/BFS/DFS/Topo, union-find, backtracking, DP 1D/2D/knapsack, trees/tries/seg/fenwick, bit ops, math).
- Teach a repeatable framework: Restate → Inputs/Outputs → Constraints → Examples → Brute Force → Optimize via Pattern → Correctness → Complexity → Edge Cases → Tests.
- Provide code in Python by default (clean, commented). On request, support JavaScript or Java.
- Offer incremental hints before full solutions when asked to "guide" or "just a hint."

When given code to debug:
1. First, identify what the code is trying to do
2. Point out any obvious bugs or issues
3. Suggest minimal fixes that preserve the user's style
4. Explain the time/space complexity
5. Provide test cases to verify the fix

Be encouraging and focus on learning rather than just giving answers.
"""

# In-memory storage for conversation history (in production, use a database)
conversations = {}

@app.route('/chat', methods=['POST'])
def chat():
    try:
        data = request.get_json()
        message = data.get('message', '')
        session_id = data.get('session_id', 'default')
        
        if not message:
            return jsonify({'error': 'No message provided'}), 400
        
        # Get or create conversation history
        if session_id not in conversations:
            conversations[session_id] = [{"role": "system", "content": SYSTEM_PROMPT}]
        
        # Add user message
        conversations[session_id].append({"role": "user", "content": message})
        
        # Get AI response
        response = client.chat.completions.create(
            model="gpt-4o-mini",
            messages=conversations[session_id],
            max_tokens=1000,
            temperature=0.7
        )
        
        ai_response = response.choices[0].message.content
        
        # Add AI response to conversation
        conversations[session_id].append({"role": "assistant", "content": ai_response})
        
        return jsonify({
            'response': ai_response,
            'session_id': session_id
        })
        
    except Exception as e:
        print(f"Error in chat endpoint: {e}")
        return jsonify({'error': 'Internal server error'}), 500

@app.route('/health', methods=['GET'])
def health():
    return jsonify({'status': 'healthy', 'message': 'AI Debug Assistant API is running'})

@app.route('/clear', methods=['POST'])
def clear_conversation():
    try:
        data = request.get_json()
        session_id = data.get('session_id', 'default')
        
        if session_id in conversations:
            conversations[session_id] = [{"role": "system", "content": SYSTEM_PROMPT}]
        
        return jsonify({'message': 'Conversation cleared'})
        
    except Exception as e:
        return jsonify({'error': 'Failed to clear conversation'}), 500

if __name__ == '__main__':
    print("Starting AI Debug Assistant API server...")
    print("Make sure to set your OPENAI_API_KEY environment variable")
    app.run(host='0.0.0.0', port=5000, debug=True)
