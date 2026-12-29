// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0200-0299/0211.Design%20Add%20and%20Search%20Words%20Data%20Structure/Solution.java
// O(L) per addWord. A search walks letters directly and branches only at a dot, over the children
// that exist, so with at most 2 dots it visits at most 26^2 paths of length L.
class TrieNode {
    TrieNode[] children = new TrieNode[26];
    boolean isEnd;
}

class WordDictionary {
    private final TrieNode root = new TrieNode();

    public WordDictionary() {
    }

    public void addWord(String word) {
        TrieNode node = root;
        for (int i = 0; i < word.length(); i++) {
            int idx = word.charAt(i) - 'a';
            if (node.children[idx] == null) {
                node.children[idx] = new TrieNode();
            }
            node = node.children[idx];
        }
        node.isEnd = true;
    }

    public boolean search(String word) {
        return match(word, 0, root);
    }

    // An index instead of word.substring(i + 1): no copy of the rest of the pattern per branch.
    private boolean match(String word, int i, TrieNode node) {
        for (; i < word.length(); i++) {
            char c = word.charAt(i);
            if (c == '.') {
                // The first child that fits so far can still fail later: try every one.
                for (TrieNode child : node.children) {
                    if (child != null && match(word, i + 1, child)) {
                        return true;
                    }
                }
                return false;
            }
            node = node.children[c - 'a'];
            if (node == null) {
                return false;
            }
        }
        // Reaching a node is not enough: it may only be the beginning of a longer word.
        return node.isEnd;
    }
}
