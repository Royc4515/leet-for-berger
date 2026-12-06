// O(L) per add. Nodes live in one growable array and refer to their children by index (0 means
// "no child", since node 0 is the root and is never anyone's child). A search walks letters
// directly and branches only at a dot, so with at most 2 dots it visits at most 26^2 paths.
typedef struct {
    int next[26];
    bool isEnd;
} TrieNode;

typedef struct {
    TrieNode* nodes;
    int count, cap;
} WordDictionary;

WordDictionary* wordDictionaryCreate() {
    WordDictionary* obj = malloc(sizeof(WordDictionary));
    obj->cap = 1024;
    obj->nodes = calloc(obj->cap, sizeof(TrieNode));
    obj->count = 1; // the root
    return obj;
}

static int newNode(WordDictionary* obj) {
    if (obj->count == obj->cap) {
        obj->nodes = realloc(obj->nodes, sizeof(TrieNode) * obj->cap * 2);
        // realloc does not zero the new half, and a zero child index means "no child".
        memset(obj->nodes + obj->cap, 0, sizeof(TrieNode) * obj->cap);
        obj->cap *= 2;
    }
    return obj->count++;
}

void wordDictionaryAddWord(WordDictionary* obj, char* word) {
    int node = 0;
    for (; *word; word++) {
        int c = *word - 'a';
        if (!obj->nodes[node].next[c]) {
            // Read the index first: newNode may move the array, invalidating pointers into it.
            int child = newNode(obj);
            obj->nodes[node].next[c] = child;
        }
        node = obj->nodes[node].next[c];
    }
    obj->nodes[node].isEnd = true;
}

static bool match(const WordDictionary* obj, const char* s, int node) {
    for (; *s; s++) {
        if (*s == '.') {
            // The first child that fits so far can still fail later: try every one.
            for (int c = 0; c < 26; c++) {
                int child = obj->nodes[node].next[c];
                if (child && match(obj, s + 1, child)) return true;
            }
            return false;
        }
        node = obj->nodes[node].next[*s - 'a'];
        if (!node) return false;
    }
    // Reaching a node is not enough: it may only be the beginning of a longer word.
    return obj->nodes[node].isEnd;
}

bool wordDictionarySearch(WordDictionary* obj, char* word) {
    return match(obj, word, 0);
}

void wordDictionaryFree(WordDictionary* obj) {
    free(obj->nodes);
    free(obj);
}
