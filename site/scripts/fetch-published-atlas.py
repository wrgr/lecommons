"""Fetch an Atlas release using a short-lived Sites credential over stdin."""

import json
import os
from pathlib import Path
import re
import subprocess
import sys
import termios
from urllib.parse import urlsplit


def main():
    directory, revision = sys.argv[1:]
    if not re.fullmatch('[0-9a-f]{40}', revision):
        raise ValueError('Pass the commit SHA of the published Atlas version.')
    destination = Path(directory).resolve()
    if not destination.is_dir() or any(destination.iterdir()):
        raise ValueError('Pass an empty directory for the Atlas fetch.')
    attributes = termios.tcgetattr(0)
    hidden = attributes.copy()
    hidden[3] &= ~termios.ECHO
    try:
        termios.tcsetattr(0, termios.TCSANOW, hidden)
        print('Ready for hidden Sites credential JSON.', flush=True)
        credential = json.loads(input())
    finally:
        termios.tcsetattr(0, termios.TCSANOW, attributes)

    url = credential['remote_url']
    parsed = urlsplit(url)
    if parsed.scheme != 'https' or parsed.hostname != 'git.chatgpt-team.site' or parsed.username is not None:
        raise ValueError('Expected the Atlas Sites source repository URL.')
    branch = credential['branch']
    if not re.fullmatch(r'[\w/.-]+', branch):
        raise ValueError('Invalid Sites source branch.')
    env = dict(os.environ, GIT_TERMINAL_PROMPT='0')
    if credential.get('token'):
        env.update(GIT_CONFIG_COUNT='1', GIT_CONFIG_KEY_0='http.extraHeader',
                   GIT_CONFIG_VALUE_0='Authorization: Bearer '+credential['token'])
    subprocess.run(['git', 'init', '--bare', '--quiet', directory], check=True)
    git = ['git', '-C', directory]
    subprocess.run(git + ['fetch', '--no-tags', url, f'refs/heads/{branch}'], env=env, check=True)
    subprocess.run(git + ['cat-file', '-e', revision+'^{commit}'], check=True)
    print(f'Fetched Atlas publication {revision}.')


if __name__ == '__main__':
    main()
