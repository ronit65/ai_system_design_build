# Research papers

The twelve papers below explain where today's LLM systems come from. Each summary covers the problem the paper solved, the key idea, and what it changes when we design AI systems.

## Attention Is All You Need
<!--
short: Transformer
year: 2017
venue: NeurIPS 2017
authors: Ashish Vaswani, Noam Shazeer, Niki Parmar, Jakob Uszkoreit, Llion Jones, Aidan N. Gomez, Łukasz Kaiser, Illia Polosukhin
org: Google Brain, Google Research, University of Toronto
arxiv: 1706.03762
idea: Replaced recurrence with self-attention, creating the Transformer that every modern LLM is built on.
-->

### The problem

Before 2017, the best language models were recurrent neural networks (RNNs and LSTMs). They read text one token at a time, so each step had to wait for the previous one. That made training slow and hard to spread across many GPUs, and information from far back in a long sentence faded away.

### The key idea

Drop recurrence completely and use only **attention**. In self-attention, every token looks at every other token in the sequence at once and decides how much each one matters. Because all positions are processed together, training becomes highly parallel on GPUs.

### How it works

- Each token is turned into a **Query**, a **Key**, and a **Value** vector. Attention scores come from comparing a token's Query with every Key, and the output is a weighted mix of the Values.
- **Multi-head attention** runs several attention operations in parallel, so the model can track different kinds of relationships at the same time.
- Since attention has no sense of order, **positional encodings** are added to the token embeddings.
- The original model is an **encoder-decoder** built for translation. It reached 28.4 BLEU on WMT 2014 English-to-German, a new state of the art, while training much faster than earlier models.

### Why it matters for AI system design

Almost every component in this guide exists because of the Transformer. The Key and Value vectors from this paper are exactly what the [KV Cache](#kv-cache) stores. Attention compares every token with every other token, so its cost grows with the square of the context length, which is why long prompts are slow and expensive and why techniques like [FlashAttention](#flash-attention) and [Grouped Query Attention](#grouped-query-attention-gqa) matter. The split between processing the whole prompt in parallel and generating one token at a time is the root of [prefill and decode](#prefill-and-decode-the-two-phases-of-llm-inference).

## BERT: Pre-training of Deep Bidirectional Transformers for Language Understanding
<!--
short: BERT
year: 2018
venue: NAACL 2019
authors: Jacob Devlin, Ming-Wei Chang, Kenton Lee, Kristina Toutanova
org: Google AI Language
arxiv: 1810.04805
idea: Pre-trained a bidirectional Transformer encoder with masked language modeling, then fine-tuned it for many tasks.
-->

### The problem

Language models of the time read text in one direction only (left to right). For understanding tasks such as question answering or classification, a word's meaning depends on the words on **both** sides of it, and one-directional models could not use that full context.

### The key idea

Use only the **encoder** half of the Transformer and pre-train it with a **masked language model** objective: hide some words and ask the model to predict them from the words on both sides. Then fine-tune the same pre-trained model on each downstream task with just one small extra output layer.

### How it works

- About 15% of input tokens are selected for prediction; most of them are replaced with a `[MASK]` token.
- A second pre-training task, **next sentence prediction**, teaches the model whether one sentence follows another.
- Two sizes were released: BERT-Base (110M parameters) and BERT-Large (340M parameters).
- BERT set new state-of-the-art results on eleven NLP tasks, including the GLUE benchmark and SQuAD question answering.

### Why it matters for AI system design

BERT is the ancestor of the encoder models that power retrieval. Most [embedding models](#choosing-an-embedding-model) used for [vector search](#vector-database) are BERT-style encoders. [Rerankers](#reranking) are usually BERT-style cross-encoders that read the query and a document together, and [ColBERT](#colbert-and-late-interaction) is built directly on BERT. Because these models are small, they are cheap to run next to an LLM in a [RAG pipeline](#rag-retrieval-augmented-generation).

## Language Models are Few-Shot Learners
<!--
short: GPT-3
year: 2020
venue: NeurIPS 2020
authors: Tom B. Brown, Benjamin Mann, Nick Ryder, Melanie Subbiah, Jared Kaplan, Prafulla Dhariwal and others
org: OpenAI
arxiv: 2005.14165
idea: Showed that a 175B-parameter model can learn new tasks from a few examples in the prompt, with no fine-tuning.
-->

### The problem

Even after pre-training, models like BERT still needed a labeled dataset and a fine-tuning run for every new task. Collecting that data is slow and expensive, and humans do not need thousands of examples to learn a new task.

### The key idea

Scale a decoder-only Transformer to **175 billion parameters** and give it the task directly in the prompt. With a short instruction and a few worked examples (**few-shot**), one example (**one-shot**), or none at all (**zero-shot**), the model performs the task without any weight updates. The paper calls this **in-context learning**.

### How it works

- GPT-3 is a decoder-only Transformer trained to predict the next token on about 300 billion tokens of web text, books, and Wikipedia.
- The authors trained eight model sizes, from 125M to 175B parameters, and found that in-context learning keeps improving as models get bigger.
- The paper also documents limits: weak results on some reasoning and comparison tasks, and concerns about bias and misuse.

### Why it matters for AI system design

GPT-3 started the "model behind an API" era that this guide is built around. Instead of training a model per task, teams write prompts, which is why [prompt management](#prompt-management) and [evaluation](#evaluation-pipeline) became core parts of the stack. Few-shot examples make prompts longer, which raises cost and latency per request and makes [prompt caching](#prompt-cache) valuable. Its sheer size is also why serving large models needs [GPU planning](#back-of-the-envelope-estimation-for-ai) and [scaling techniques](#scaling-ai-systems).

## Scaling Laws for Neural Language Models
<!--
short: Scaling laws
year: 2020
venue: arXiv preprint
authors: Jared Kaplan, Sam McCandlish, Tom Henighan, Tom B. Brown, Benjamin Chess, Rewon Child, Scott Gray, Alec Radford, Jeffrey Wu, Dario Amodei
org: OpenAI, Johns Hopkins University
arxiv: 2001.08361
idea: Found that model loss falls as a smooth power law in model size, data, and compute.
-->

### The problem

Training a large model costs a lot of money, so teams need to know in advance what a bigger model, more data, or more compute will buy them. Before this paper, those choices were mostly guesswork.

### The key idea

Language model performance follows simple, predictable **power laws**. The test loss goes down smoothly as we increase the number of parameters (N), the size of the dataset (D), or the amount of training compute (C), across many orders of magnitude. Architecture details such as depth versus width matter much less than overall scale.

### How it works

- The authors trained many models, from very small to about 1.5 billion parameters, and fit curves to their loss.
- Larger models were found to be more **sample-efficient**: they reach the same loss with fewer training tokens.
- For a fixed compute budget, the paper recommended spending most extra compute on **bigger models** and training them on relatively little data, stopping well before they converge. The Chinchilla paper later revised this advice.

### Why it matters for AI system design

Scaling laws are why frontier models became so large, and large models are what make inference expensive. They also explain a key design trade-off: a bigger model is usually more capable, but every request costs more GPU memory and time. That trade-off drives [LLM routing](#llm-routing-model-routing) between big and small models, [model selection](#step-5-model-selection-and-prompting), and [cost optimization](#cost-optimization).

## Training Compute-Optimal Large Language Models
<!--
short: Chinchilla
year: 2022
venue: NeurIPS 2022
authors: Jordan Hoffmann, Sebastian Borgeaud, Arthur Mensch, Elena Buchatskaya, Trevor Cai, Eliza Rutherford, Diego de Las Casas and others
org: DeepMind
arxiv: 2203.15556
idea: Showed that model size and training tokens should grow together, about 20 tokens per parameter.
-->

### The problem

Following the earlier scaling laws, labs built ever larger models (GPT-3 at 175B, Gopher at 280B) but trained them on roughly 300 billion tokens. Were these models the best use of their compute budget?

### The key idea

No. For a fixed compute budget, **model size and the number of training tokens should be scaled in equal proportion**: when you double the model, you should also double the data. Most large models of the time were badly **undertrained**. A common rule of thumb from this work is about **20 training tokens per parameter**.

### How it works

- The authors trained more than 400 models, from 70M to over 16B parameters, on 5 to 500 billion tokens, and used three different methods to estimate the compute-optimal balance.
- To test the result, they trained **Chinchilla**: 70B parameters on 1.4 trillion tokens, using the same compute as the 280B-parameter Gopher.
- Chinchilla outperformed Gopher, GPT-3, and other much larger models on a wide range of benchmarks.

### Why it matters for AI system design

A smaller model trained on more data gives similar quality at a fraction of the **inference** cost: less GPU memory, faster tokens, cheaper serving. That shift is why strong small and mid-sized models exist and why [self-hosting smaller models](#5-self-host-smaller-models) and [LLM routing](#llm-routing-model-routing) are realistic options. Later open models such as LLaMA pushed even further, training small models on far more tokens than Chinchilla-optimal because inference cost matters more than training cost in production.

## Training language models to follow instructions with human feedback
<!--
short: InstructGPT
year: 2022
venue: NeurIPS 2022
authors: Long Ouyang, Jeff Wu, Xu Jiang, Diogo Almeida, Carroll L. Wainwright, Pamela Mishkin, Chong Zhang, Sandhini Agarwal, Katarina Slama, Alex Ray and others
org: OpenAI
arxiv: 2203.02155
idea: Used reinforcement learning from human feedback (RLHF) to make GPT-3 follow instructions and be more helpful.
-->

### The problem

GPT-3 was trained to predict the next token on internet text, not to help a user. Asked a question, it might continue the text in strange ways, make things up, or produce harmful output. Being bigger did not fix this: the training goal and the user's goal were simply different.

### The key idea

**Align** the model with what people want using human feedback, in three steps: show the model good answers, teach a reward model what people prefer, then optimize the language model against that reward. This method is known as **RLHF** (reinforcement learning from human feedback).

### How it works

1. **Supervised fine-tuning (SFT):** labelers write ideal responses to prompts, and GPT-3 is fine-tuned on them.
2. **Reward model:** labelers rank several model outputs for the same prompt, and a reward model learns to predict which output people prefer.
3. **Reinforcement learning:** the SFT model is optimized with the PPO algorithm to produce outputs the reward model scores highly, with a penalty for drifting too far from the original model.

In human evaluations, outputs from the **1.3B-parameter InstructGPT** were preferred to those of the **175B GPT-3**, despite having over 100 times fewer parameters. InstructGPT also made up facts less often.

### Why it matters for AI system design

This is the recipe behind chat assistants: the models we call through APIs are instruction-tuned, which is why a plain instruction in a prompt works at all. It also shows that alignment and fine-tuning can matter more than raw size, a point that shapes [model selection](#step-5-model-selection-and-prompting) and [fine-tuning infrastructure](#fine-tuning-infrastructure). Alignment reduces bad outputs but does not remove them, so production systems still need [guardrails](#guardrails-and-safety) and [evaluation](#evaluation-pipeline).

## Chain-of-Thought Prompting Elicits Reasoning in Large Language Models
<!--
short: Chain-of-Thought
year: 2022
venue: NeurIPS 2022
authors: Jason Wei, Xuezhi Wang, Dale Schuurmans, Maarten Bosma, Brian Ichter, Fei Xia, Ed H. Chi, Quoc V. Le, Denny Zhou
org: Google Research, Brain Team
arxiv: 2201.11903
idea: Showed that prompting a model to write out intermediate reasoning steps greatly improves multi-step reasoning.
-->

### The problem

Large models were good at many tasks but struggled with problems that need several steps, such as math word problems, symbolic puzzles, and commonsense reasoning. Asking for the final answer directly often gave a wrong one.

### The key idea

Show the model a few examples where the answer comes **after a written-out chain of reasoning**, the way a person would work it out on paper. The model then produces its own step-by-step reasoning for the new question before giving the answer, and accuracy goes up sharply.

### How it works

- Each few-shot example in the prompt is a triple: question, reasoning steps, answer.
- With chain-of-thought prompting, the 540B-parameter PaLM model reached state-of-the-art accuracy on the GSM8K math word problem benchmark, beating a fine-tuned GPT-3 with a verifier.
- The benefit is an **emergent ability of scale**: it appears in models of about 100 billion parameters and above, and can hurt smaller models.

### Why it matters for AI system design

Chain-of-thought trades **more output tokens for better answers**. Output tokens are the slow and expensive part of inference, so reasoning increases both latency and cost, which must be planned for in [token estimates](#token-estimation) and [cost optimization](#cost-optimization). The same idea grew into reasoning models and [test-time compute](#test-time-compute-inference-time-scaling), and it underpins how [AI agents](#ai-agents-and-agentic-systems) think before acting. See also [prompt management](#prompt-management) for related techniques.

## Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks
<!--
short: RAG
year: 2020
venue: NeurIPS 2020
authors: Patrick Lewis, Ethan Perez, Aleksandra Piktus, Fabio Petroni, Vladimir Karpukhin, Naman Goyal, Heinrich Küttler, Mike Lewis, Wen-tau Yih, Tim Rocktäschel, Sebastian Riedel, Douwe Kiela
org: Facebook AI Research, University College London, New York University
arxiv: 2005.11401
idea: Combined a neural retriever with a text generator so the model can look up documents while answering.
-->

### The problem

Language models store knowledge in their weights. That knowledge cannot be easily updated, the model cannot show where a fact came from, and it tends to make things up on questions that need specific facts.

### The key idea

Give the generator an external memory. A **retriever** first finds relevant passages from a large document index, and a **generator** writes the answer conditioned on both the question and those passages. The paper calls the model weights **parametric memory** and the document index **non-parametric memory**.

### How it works

- The retriever is **Dense Passage Retrieval (DPR)**: two BERT-based encoders turn the query and documents into vectors, and the closest documents are found with maximum inner product search.
- The index covers Wikipedia, split into about 21 million passages.
- The generator is **BART**, a pre-trained sequence-to-sequence model. The query encoder and the generator are fine-tuned together, while the document index stays fixed.
- Two variants: **RAG-Sequence** uses the same retrieved passages for the whole answer, while **RAG-Token** can use different passages for each generated token.
- RAG set new state-of-the-art results on open-domain question answering, and its answers were more specific and factual than a model without retrieval. Replacing the index updates the model's knowledge without retraining.

### Why it matters for AI system design

This paper named the most common LLM application pattern. A modern [RAG system](#rag-retrieval-augmented-generation) keeps the same shape (retrieve, then generate) but usually leaves the LLM frozen and improves the retrieval side: [document parsing](#document-parsing-and-ingestion), [chunking](#chunking-strategies), [embeddings](#embeddings-pipeline), [vector databases](#vector-database), [hybrid search](#hybrid-search), and [reranking](#reranking). See also [when to use RAG and when to use fine-tuning](#when-should-i-use-rag-and-when-should-i-use-fine-tuning).

## LoRA: Low-Rank Adaptation of Large Language Models
<!--
short: LoRA
year: 2021
venue: ICLR 2022
authors: Edward J. Hu, Yelong Shen, Phillip Wallis, Zeyuan Allen-Zhu, Yuanzhi Li, Shean Wang, Lu Wang, Weizhu Chen
org: Microsoft
arxiv: 2106.09685
idea: Fine-tunes a model by training small low-rank matrices next to frozen weights, cutting trainable parameters by up to 10,000x.
-->

### The problem

Full fine-tuning updates every weight in the model. For a model like GPT-3 with 175B parameters, that needs huge GPU memory during training, and every fine-tuned version is another full copy of the model to store and serve.

### The key idea

The change a model needs for a new task is **low-rank**: it can be captured by far fewer numbers than the full weight matrix. So freeze the original weights W and learn the update as the product of two small matrices, **ΔW = B × A**, where the rank r is tiny (for example 4 or 8).

### How it works

- For a weight matrix of size d × k, LoRA trains A (r × k) and B (d × r) instead of all d × k values. B starts at zero, so training begins from the original model.
- LoRA is usually applied to the attention projection matrices.
- On GPT-3 175B, LoRA reduced the number of trainable parameters by **10,000 times** and GPU memory during training by **3 times**, while matching or beating full fine-tuning quality.
- After training, B × A can be **merged** into W, so the model runs with **no extra inference latency**.

### Why it matters for AI system design

LoRA made fine-tuning cheap enough to be routine, which is why it is the default choice in [fine-tuning infrastructure](#fine-tuning-infrastructure). Adapters are only megabytes in size, so one base model can serve many customers or tasks by swapping adapters, a natural fit for [multi-tenancy](#multi-tenancy). Inference engines such as vLLM can serve many LoRA adapters on the same GPU at once. Combined with [quantization](#quantization), the same idea led to QLoRA, which fine-tunes large models on a single GPU.

## LLaMA: Open and Efficient Foundation Language Models
<!--
short: LLaMA
year: 2023
venue: arXiv preprint
authors: Hugo Touvron, Thibaut Lavril, Gautier Izacard, Xavier Martinet, Marie-Anne Lachaux, Timothée Lacroix, Baptiste Rozière, Naman Goyal, Eric Hambro, Faisal Azhar, Aurelien Rodriguez, Armand Joulin, Edouard Grave, Guillaume Lample
org: Meta AI
arxiv: 2302.13971
idea: Trained 7B to 65B models on public data only, with the 13B model beating GPT-3 on most benchmarks.
-->

### The problem

The strongest language models were closed and very large, so researchers and companies could not study them, run them on their own hardware, or adapt them. Many also used private training data.

### The key idea

Train **smaller models on many more tokens** than earlier scaling advice suggested, using only **publicly available data**. A smaller model trained longer costs more to train but is much cheaper to run, and inference cost is what matters once a model is deployed.

### How it works

- Four sizes: 7B, 13B, 33B, and 65B parameters. The 7B and 13B models were trained on 1 trillion tokens, and the 33B and 65B models on 1.4 trillion tokens.
- The data came from public sources such as CommonCrawl, C4, GitHub, Wikipedia, books, arXiv, and Stack Exchange.
- Architecture improvements over the original Transformer: pre-normalization with **RMSNorm**, the **SwiGLU** activation, and **rotary positional embeddings (RoPE)**.
- **LLaMA-13B outperformed GPT-3 (175B)** on most benchmarks, and LLaMA-65B was competitive with Chinchilla-70B and PaLM-540B. The model weights were released to the research community.

### Why it matters for AI system design

LLaMA started the wave of open-weight models that makes **self-hosting** practical. Running our own model brings in everything from the serving side of this guide: an [inference server](#inference-server) such as vLLM, [GPU hardware](#ai-hardware-gpu-tpu-and-lpu), [quantization](#quantization), [fine-tuning with LoRA](#fine-tuning-infrastructure), and [scaling](#scaling-ai-systems). The RoPE positional scheme it popularized also plays a part in [long-context behavior](#context-rot-lost-in-the-middle-and-rope-decay).

## FlashAttention: Fast and Memory-Efficient Exact Attention with IO-Awareness
<!--
short: FlashAttention
year: 2022
venue: NeurIPS 2022
authors: Tri Dao, Daniel Y. Fu, Stefano Ermon, Atri Rudra, Christopher Ré
org: Stanford University, University at Buffalo
arxiv: 2205.14135
idea: Computes exact attention in tiles inside fast on-chip memory, making it faster and linear in memory.
-->

### The problem

Standard attention builds a full N × N score matrix for a sequence of N tokens and writes it to the GPU's main memory (HBM). For long sequences this is slow and uses a lot of memory. The real bottleneck is not the math but **moving data** between HBM and the GPU's small, fast on-chip memory (SRAM).

### The key idea

Make attention **IO-aware**. Split the inputs into blocks that fit in SRAM, compute attention block by block, and never write the full N × N matrix to HBM. The result is **exact** attention, not an approximation, with far fewer memory reads and writes.

### How it works

- **Tiling:** load blocks of Q, K, and V into SRAM and compute partial results there, combining them with a running (online) softmax.
- **Recomputation:** in the backward pass, recompute attention scores on the fly instead of storing them, trading a little extra compute for much less memory traffic.
- Memory use grows **linearly** with sequence length instead of quadratically.
- Results: about 15% faster end-to-end BERT-large training, about 3x faster GPT-2 training, and the ability to train with much longer context.

### Why it matters for AI system design

FlashAttention is now built into almost every training and [inference engine](#choosing-an-inference-engine). It is a big reason long context windows became affordable, and it speeds up the [prefill phase](#prefill-and-decode-the-two-phases-of-llm-inference) where the whole prompt is processed at once. It is also a good lesson for AI systems in general: on GPUs, **memory bandwidth** is often the limit, not compute. See [Flash Attention](#flash-attention) in the inference optimization chapter.

## Direct Preference Optimization: Your Language Model is Secretly a Reward Model
<!--
short: DPO
year: 2023
venue: NeurIPS 2023
authors: Rafael Rafailov, Archit Sharma, Eric Mitchell, Stefano Ermon, Christopher D. Manning, Chelsea Finn
org: Stanford University
arxiv: 2305.18290
idea: Aligns a model to human preferences with one simple loss, without a reward model or reinforcement learning.
-->

### The problem

RLHF, as used in InstructGPT, works but is complex and unstable. It needs a separate reward model, a reinforcement learning algorithm (PPO), sampling from the model during training, and careful tuning of many hyperparameters.

### The key idea

The RLHF objective can be solved in closed form, which links the best policy directly to the reward. Using that link, the model can be trained **directly on preference pairs** with a simple classification-style loss. The language model itself acts as the reward model, hence the subtitle.

### How it works

- The training data is the same as for RLHF: for each prompt, a **preferred** answer and a **rejected** answer.
- The loss increases the probability of the preferred answer and decreases the probability of the rejected one, measured relative to a frozen **reference model** (usually the SFT model). A parameter β controls how far the model may move away from the reference.
- No reward model is trained and no sampling is needed during training: it is ordinary supervised training.
- DPO matched or beat PPO-based RLHF on sentiment control, summarization, and dialogue tasks, while being much simpler and more stable.

### Why it matters for AI system design

DPO made preference tuning practical for teams without a large RL setup, so it is now a standard step in open model training and in [fine-tuning infrastructure](#fine-tuning-infrastructure). If we collect user feedback such as thumbs up and thumbs down in production through [observability](#observability-in-ai-systems), those preference pairs can feed a DPO run to improve the model. As with any fine-tuning, the result must be checked with a solid [evaluation pipeline](#evaluation-pipeline) before it ships.
