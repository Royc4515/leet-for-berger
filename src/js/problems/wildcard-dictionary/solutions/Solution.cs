// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0200-0299/0211.Design%20Add%20and%20Search%20Words%20Data%20Structure/Solution.cs
// O(L) per AddWord. A search walks letters directly and branches only at a dot, over the children
// that exist, so with at most 2 dots it visits at most 26^2 paths of length L.
public class TrieNode {
    public TrieNode[] Children = new TrieNode[26];
    public bool IsEnd;
}

public class WordDictionary {
    private readonly TrieNode root = new TrieNode();

    public WordDictionary() {
    }

    public void AddWord(string word) {
        TrieNode node = root;
        foreach (char c in word) {
            int idx = c - 'a';
            node.Children[idx] ??= new TrieNode();
            node = node.Children[idx];
        }
        node.IsEnd = true;
    }

    public bool Search(string word) {
        return Match(word, 0, root);
    }

    // An index instead of word.Substring(i + 1): no copy of the rest of the pattern per branch.
    private bool Match(string word, int i, TrieNode node) {
        for (; i < word.Length; i++) {
            char c = word[i];
            if (c == '.') {
                // The first child that fits so far can still fail later: try every one.
                foreach (TrieNode child in node.Children) {
                    if (child != null && Match(word, i + 1, child)) {
                        return true;
                    }
                }
                return false;
            }
            node = node.Children[c - 'a'];
            if (node == null) {
                return false;
            }
        }
        // Reaching a node is not enough: it may only be the beginning of a longer word.
        return node.IsEnd;
    }
}
