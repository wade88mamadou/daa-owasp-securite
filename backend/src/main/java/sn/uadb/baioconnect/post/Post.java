package sn.uadb.baioconnect.post;

import java.time.Instant;
import java.time.LocalDate;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import sn.uadb.baioconnect.user.User;

@Entity
@Table(name = "posts")
public class Post {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 150)
    private String title;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private Category category;

    @Column(nullable = false)
    private String content;

    private LocalDate deadline;

    @Column(name = "apply_url", length = 500)
    private String applyUrl;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private PostStatus status;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "author_id")
    private User author;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected Post() {
        // requis par JPA
    }

    public Post(String title, Category category, String content, LocalDate deadline, String applyUrl, User author) {
        this.title = title;
        this.category = category;
        this.content = content;
        this.deadline = deadline;
        this.applyUrl = applyUrl;
        this.author = author;
        this.status = PostStatus.PUBLISHED;
        this.createdAt = Instant.now();
        this.updatedAt = this.createdAt;
    }

    public void update(String title, Category category, String content, LocalDate deadline, String applyUrl) {
        this.title = title;
        this.category = category;
        this.content = content;
        this.deadline = deadline;
        this.applyUrl = applyUrl;
        this.updatedAt = Instant.now();
    }

    public void archive() {
        this.status = PostStatus.ARCHIVED;
        this.updatedAt = Instant.now();
    }

    public Long getId() {
        return id;
    }

    public String getTitle() {
        return title;
    }

    public Category getCategory() {
        return category;
    }

    public String getContent() {
        return content;
    }

    public LocalDate getDeadline() {
        return deadline;
    }

    public String getApplyUrl() {
        return applyUrl;
    }

    public PostStatus getStatus() {
        return status;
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
