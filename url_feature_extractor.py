# url_feature_extractor.py
"""
Lightweight URL feature extraction for GuardX AI.
- Robust IPv4 host detection (netloc only)
- No false penalties for the scheme '://'
- Suspicion = '@' anywhere + runs of hyphens ('--' or longer) in host/path
- Returns a clean dict used by app.py
"""

import re
from urllib.parse import urlparse

# Strict IPv4 regex, applied to hostname only (no ports)
_IPV4 = re.compile(
    r'^(25[0-5]|2[0-4]\d|[01]?\d\d?)\.'
    r'(25[0-5]|2[0-4]\d|[01]?\d\d?)\.'
    r'(25[0-5]|2[0-4]\d|[01]?\d\d?)\.'
    r'(25[0-5]|2[0-4]\d|[01]?\d\d?)$'
)

def _has_ip_host(host: str) -> int:
    """
    Returns 1 if the hostname is a raw IPv4 address, else 0.
    """
    host = (host or '').split(':', 1)[0]  # strip port if present
    return 1 if _IPV4.match(host) else 0

def _suspicious_count(url: str) -> int:
    """
    Count truly suspicious patterns (not the harmless '://').
    Signals:
      - '@' anywhere in host/path
      - runs of hyphens like '--' or longer (often used in obfuscation)
    """
    try:
        u = urlparse(url)
        host = u.hostname or ''
        path = u.path or ''
        count = host.count('@') + path.count('@')
        count += len(re.findall(r'-{2,}', host + path))  # '--' or longer
        return count
    except Exception:
        return 0

def extract_features(url: str) -> dict:
    """
    Extracts structural features from a URL for GuardX scoring.
    Returns:
      {
        'hostname': str,
        'url_length': int,
        'has_ip_address': int(0|1),
        'suspicious_char_count': int
      }
    """
    try:
        u = urlparse(url)
        host = (u.hostname or '').lower()
        return {
            'hostname': host,
            'url_length': len(url),
            'has_ip_address': _has_ip_host(host),
            'suspicious_char_count': _suspicious_count(url),
        }
    except Exception:
        # fail-safe defaults
        return {
            'hostname': '',
            'url_length': len(url),
            'has_ip_address': 0,
            'suspicious_char_count': 0,
        }
