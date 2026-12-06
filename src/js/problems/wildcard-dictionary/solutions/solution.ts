// O(L) per addWord. A search walks letters directly and branches only at a dot, over the children
// that exist, so with at most 2 dots it visits at most 26^2 paths of length L.
class TrieNode {
  children: (TrieNode | undefined)[] = new Array(26);
  isEnd = false;
}

class WordDictionary {
  private root = new TrieNode();

  addWord(word: string): void {
    let node = this.root;
    for (let i = 0; i < word.length; i++) {
      const idx = word.charCodeAt(i) - 97;
      if (!node.children[idx]) node.children[idx] = new TrieNode();
      node = node.children[idx]!;
    }
    node.isEnd = true;
  }

  search(word: string): boolean {
    return this.match(word, 0, this.root);
  }

  private match(word: string, i: number, node: TrieNode): boolean {
    for (; i < word.length; i++) {
      if (word[i] === '.') {
        // The first child that fits so far can still fail later: try every one before giving up.
        for (const child of node.children) {
          if (child && this.match(word, i + 1, child)) return true;
        }
        return false;
      }
      const next = node.children[word.charCodeAt(i) - 97];
      if (!next) return false;
      node = next;
    }
    // Reaching a node is not enough: it may only be the beginning of a longer word.
    return node.isEnd;
  }
}
