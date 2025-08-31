from flask import Flask, request, jsonify
from flask_cors import CORS
import json

app = Flask(__name__)
CORS(app)

# Store submitted data (in production, use a database)
submissions = []

@app.route('/process-form', methods=['POST'])
def process_form():
    try:
        data = request.get_json()
        
        # Validate required fields
        required_fields = ['name', 'email', 'department']
        for field in required_fields:
            if field not in data or not data[field]:
                return jsonify({'error': f'Missing {field}'}), 400
        
        # Process the data
        processed_data = {
            'id': len(submissions) + 1,
            'name': data['name'],
            'email': data['email'],
            'department': data['department'],
            'status': 'processed'
        }
        
        submissions.append(processed_data)
        
        return jsonify({
            'message': 'Form processed successfully',
            'data': processed_data
        }), 200
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/health', methods=['GET'])
def health_check():
    return jsonify({'status': 'healthy'}), 200

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)