package sn.uadb.baioconnect.comment;

import java.time.Instant;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import sn.uadb.baioconnect.post.Post;
import sn.uadb.baioconnect.user.User;

@Entity
@Table(name = "comments")
public class Comment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** Texte brut : il est échappé à l'affichage, jamais interprété comme du HTML. */
    @Column(nullable = false, length = 1000)
    private String content;

    /** Vrai si l'auteur est un agent BAIO. Décidé par le serveur, jamais par le client. */
    @Column(nullable = false)
    private boolean official;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "post_id")
    private Post post;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "author_id")
    private User author;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected Comment() {
        // requis par JPA
    }

    public Comment(String content, Post post, User author) {
        this.content = content;
        this.post = post;
        this.author = author;
        this.official = author.isAgent();
        this.createdAt = Instant.now();
        this.updatedAt = this.createdAt;
    }

    public void edit(String content) {
        this.content = content;
        this.updatedAt = Instant.now();
    }

    public boolean isWrittenBy(User user) {
        return author.getId().equals(user.getId());
    }

    public Long getId() {
        return id;
    }

    public String getContent() {
        return content;
    }

    public boolean isOfficial() {
        return official;
    }

    public Post getPost() {
        return post;
    }

    public User getAuthor() {
        return author;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}
