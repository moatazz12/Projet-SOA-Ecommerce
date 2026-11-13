package com.soa.product.config;

import org.springframework.cache.annotation.EnableCaching;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.redis.cache.RedisCacheConfiguration;
import org.springframework.data.redis.cache.RedisCacheManager;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.serializer.JdkSerializationRedisSerializer;
import org.springframework.data.redis.serializer.RedisSerializationContext;
import org.springframework.data.redis.serializer.StringRedisSerializer;

import java.time.Duration;

/**
 * Configuration du cache distribué Redis.
 *
 * <p>Les valeurs sont sérialisées avec {@link JdkSerializationRedisSerializer} :
 * {@code ProductResponseDTO} implémente {@code Serializable} et les listes cachées sont
 * des {@code ArrayList}, ce qui garantit un aller-retour Redis fiable (le
 * {@code GenericJackson2JsonRedisSerializer} échouait à relire les listes immuables Java 17).</p>
 */
@Configuration
@EnableCaching
public class RedisConfig {

    public static final String PRODUCTS_CACHE = "products";
    public static final String PRODUCTS_LIST_CACHE = "products-list";

    @Bean
    public RedisCacheConfiguration redisCacheConfiguration() {
        return RedisCacheConfiguration.defaultCacheConfig()
                .entryTtl(Duration.ofMinutes(30))
                .disableCachingNullValues()
                .serializeKeysWith(
                        RedisSerializationContext.SerializationPair
                                .fromSerializer(new StringRedisSerializer())
                )
                .serializeValuesWith(
                        RedisSerializationContext.SerializationPair
                                .fromSerializer(new JdkSerializationRedisSerializer(getClass().getClassLoader()))
                );
    }

    @Bean
    public RedisCacheManager cacheManager(RedisConnectionFactory connectionFactory,
                                          RedisCacheConfiguration redisCacheConfiguration) {
        return RedisCacheManager.builder(connectionFactory)
                .cacheDefaults(redisCacheConfiguration)
                .build();
    }
}
