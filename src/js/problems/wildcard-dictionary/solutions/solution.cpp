// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0200-0299/0211.Design%20Add%20and%20Search%20Words%20Data%20Structure/Solution.cpp
// O(L) per addWord. A search walks letters directly and branches only at a dot, over the children
// that exist, so with at most 2 dots it visits at most 26^2 paths of length L.
class WordDictionary {
private:
    struct TrieNode {
        TrieNode* children[26] = {};
        bool isEnd = false;

        ~TrieNode() {
            for (TrieNode* child : children) delete child;
        }
    };

    TrieNode root;

    // const reference and an index: no copy of the pattern per branch.
    bool match(const string& word, size_t i, TrieNode* node) {
        for (; i < word.size(); i++) {
            if (word[i] == '.') {
                // The first child that fits so far can still fail later: try every one.
                for (TrieNode* child : node->children) {
                    if (child && match(word, i + 1, child)) return true;
                }
                return false;
            }
            node = node->children[word[i] - 'a'];
            if (!node) return false;
        }
        // Reaching a node is not enough: it may only be the beginning of a longer word.
        return node->isEnd;
    }

public:
    WordDictionary() {}

    void addWord(string word) {
        TrieNode* node = &root;
        for (char c : word) {
            int idx = c - 'a';
            if (!node->children[idx]) node->children[idx] = new TrieNode();
            node = node->children[idx];
        }
        node->isEnd = true;
    }

    bool search(string word) {
        return match(word, 0, &root);
    }
};
