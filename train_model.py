# train_model.py
import pandas as pd
from sklearn.model_selection import train_test_split
from sklearn.feature_extraction.text import TfidfVectorizer 
from sklearn.naive_bayes import MultinomialNB 
from sklearn.pipeline import make_pipeline
import joblib
import warnings

warnings.filterwarnings("ignore") 

# --- 1. Load Data and Clean Labels (Final, Robust Fix) ---
try:
    # Use names=None and header=None to read all data rows initially.
    # CRITICAL FIX: The usecols=[0, 1] argument forces Pandas to only look at the first two columns (Label and Text), 
    # ignoring the extra '4 saw 4' fields causing the crash.
    data = pd.read_csv(
        'spam_data.csv', 
        encoding='latin-1', 
        sep='\t', 
        header=None, 
        usecols=[0, 1] 
    ) 
    
    # Rename columns 0 and 1
    data = data.rename(columns={0: 'label', 1: 'text'}) 
    
    # Drop rows where data might be missing after force-reading
    data.dropna(inplace=True) 

    # Map labels: 'ham' (safe) to 0, 'spam' (danger) to 1
    data['label'] = data['label'].map({'ham': 0, 'spam': 1})
    
except Exception as e:
    print(f"FATAL ERROR LOADING DATA: {e}. Check file path/integrity.")
    exit()

# --- 2. Create ML Pipeline (Vectorizer + Classifier) ---
# train_model.py (Find and edit this line)

# Add max_df=0.8: This tells the vectorizer to IGNORE any word that appears in more than 80% of the documents.
# Since words like "privacy," "terms," and common navigation words appear on almost every website/email, 
# this prevents them from being treated as unique features, calming the spam classification.
model_pipeline = make_pipeline(TfidfVectorizer(stop_words='english', max_df=0.6, min_df=5), MultinomialNB())

# --- 3. Train Model ---
X_train, X_test, y_train, y_test = train_test_split(data['text'], data['label'], test_size=0.2, random_state=42)
print("Training model...")
model_pipeline.fit(X_train, y_train)
print("Training complete.")

# --- 4. Save Pipeline ---
joblib.dump(model_pipeline, 'guardx_text_pipeline.pkl')
print("✅ Model trained and saved as guardx_text_pipeline.pkl")